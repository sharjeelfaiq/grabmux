import type { AppUpdateStatus } from '@shared/api'

/** The part of electron-updater that Grabmux uses. */
export interface Updater {
  checkForUpdates(): Promise<{ isUpdateAvailable: boolean; updateInfo: { version: string } } | null>
  downloadUpdate(): Promise<unknown>
  quitAndInstall(isSilent: boolean, isForceRunAfter: boolean): void
  on(event: 'download-progress', listener: (progress: { percent: number }) => void): unknown
}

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

  /** Downloads the version that was found. electron-updater compares its checksum. */
  async download(): Promise<AppUpdateStatus> {
    if (!this.newest || this.isReady || this.progress !== null) return this.status()
    this.problem = null
    this.progress = 0
    try {
      await (await this.start()).downloadUpdate()
      this.isReady = true
    } catch {
      this.problem = `Version ${this.newest} could not be downloaded. You can try again. Grabmux keeps working as it is.`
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

/** Loads electron-updater. It is loaded late, because it would slow the start down. */
export async function loadUpdater(testConfig?: string): Promise<Updater> {
  const { autoUpdater } = (await import('electron-updater')).default
  autoUpdater.logger = null
  autoUpdater.autoDownload = false
  autoUpdater.autoInstallOnAppQuit = false
  autoUpdater.disableWebInstaller = true
  // electron-updater sends a random number that stays the same for this PC. Hide it.
  autoUpdater.requestHeaders = { 'x-user-staging-id': 'none' }
  if (testConfig) {
    autoUpdater.forceDevUpdateConfig = true
    autoUpdater.updateConfigPath = testConfig
  }
  return autoUpdater
}
