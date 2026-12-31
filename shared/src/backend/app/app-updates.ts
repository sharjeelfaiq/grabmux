import type { AppUpdateStatus } from '@shared/api'
import type { BackendOptions } from '@shared/backend/options'

/** Finds, downloads and installs a new version. On Windows this is electron-updater. */
export interface Updater {
  checkForUpdates(): Promise<{ isUpdateAvailable: boolean; updateInfo: { version: string } } | null>
  downloadUpdate(): Promise<unknown>
  quitAndInstall(isSilent: boolean, isForceRunAfter: boolean): void
  on(event: 'download-progress', listener: (progress: { percent: number }) => void): unknown
}

/** It is not certain that the file comes from the makers of Grabmux. */
export class UncheckedUpdate extends Error {}

/** Finds newer versions of Grabmux itself. Every step waits for the user, except the check. */
export class AppUpdates {
  private updater: Promise<Updater> | undefined
  private newest: string | null = null
  private progress: number | null = null
  private isReady = false
  private checkedAt: number | null = null
  private problem: string | null = null
  private checking: Promise<void> | undefined

  constructor(
    private readonly installed: string,
    private readonly load: () => Promise<Updater>,
  ) {}

  status(): AppUpdateStatus {
    return {
      installed: this.installed,
      update: this.newest,
      progress: this.progress,
      isReady: this.isReady,
      checkedAt: this.checkedAt,
      problem: this.problem,
    }
  }

  /** Being offline is normal, so this never throws. The reason is kept for Settings. */
  async check(): Promise<AppUpdateStatus> {
    // A version that is being downloaded or is ready stays the one that is offered.
    if (this.progress === null && !this.isReady) {
      this.checking ??= this.ask().finally(() => (this.checking = undefined))
      await this.checking
    }
    return this.status()
  }

  /** Downloads the version that was found. The updater compares its checksum. */
  async download(): Promise<AppUpdateStatus> {
    if (!this.newest || this.isReady || this.progress !== null) return this.status()
    this.problem = null
    this.progress = 0
    try {
      await (await this.start()).downloadUpdate()
      this.isReady = true
    } catch (error) {
      this.problem =
        error instanceof UncheckedUpdate
          ? `Grabmux could not make sure that version ${this.newest} is really its own, so it was not installed. Your version keeps working.`
          : `Version ${this.newest} could not be downloaded, and Grabmux keeps working as it is. Try again later.`
    } finally {
      this.progress = null
    }
    return this.status()
  }

  /** Closes Grabmux, installs the downloaded version and opens it again. */
  async install(): Promise<void> {
    if (this.isReady) (await this.start()).quitAndInstall(true, true)
  }

  private async ask(): Promise<void> {
    try {
      const answer = await (await this.start()).checkForUpdates()
      this.newest = answer?.isUpdateAvailable ? answer.updateInfo.version : null
      this.checkedAt = Date.now()
      this.problem = null
    } catch {
      this.problem = 'Grabmux could not check for a new version. You may be offline.'
    }
  }

  private start(): Promise<Updater> {
    this.updater ??= this.load().then((updater) => {
      updater.on('download-progress', ({ percent }) => {
        if (this.progress !== null) this.progress = Math.min(100, Math.floor(percent))
      })
      return updater
    })
    return this.updater
  }
}

/** Installs the new version, unless something is on its way that a restart would stop. */
export async function installWhenIdle(
  { appUpdates, sending, systemEndsApp }: BackendOptions,
  work: { isDownloading: boolean; isCopying: boolean; stopEverything: () => Promise<void> },
  isBusy: boolean,
): Promise<AppUpdateStatus> {
  if (work.isDownloading || isBusy) {
    const problem = 'A video is downloading. Install the new version when it has finished.'
    return { ...appUpdates.status(), problem }
  }
  if (sending.isMoving) {
    const problem = 'A video is being sent. Install the new version when it has arrived.'
    return { ...appUpdates.status(), problem }
  }
  if (work.isCopying) {
    const problem = 'Your videos are being copied. Install the new version when that has finished.'
    return { ...appUpdates.status(), problem }
  }
  if (appUpdates.status().isReady) {
    // Nothing can start any more, so the restart cannot stop a download.
    if (!systemEndsApp) await work.stopEverything()
    await appUpdates.install()
  }
  return appUpdates.status()
}
