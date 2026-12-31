import { rm, stat } from 'node:fs/promises'
import { join } from 'node:path'
import type { FailedList } from '@shared/api'
import type { Failure } from '@shared/facts/problems/failures'
import { withShownTitle } from '@shared/facts/files/video-name'
import type { FailedVideo } from '@shared/backend/database/failed'
import type { RemovedRow, Which } from '@shared/backend/database/removed-rows'
import type { DownloadChoice } from '@shared/backend/downloads/job'
import type { BackendOptions } from '@shared/backend/options'

type FailedOptions = Pick<
  BackendOptions,
  'failed' | 'logFolder' | 'pictures' | 'settings' | 'programs'
>

/** The failed downloads in the history. The log of each one goes together with its entry. */
interface Queued {
  videoId: string
  title: string
  siteTitle?: string | undefined
}

export class FailedVideos {
  private readonly removed: RemovedRow[] = []
  /** Since when those have failed that are tried once more without the user, so that this ends one day. */
  private readonly since = new Map<string, number>()

  constructor(private readonly options: FailedOptions) {}

  list(): Promise<FailedList> {
    return Promise.all(
      this.options.failed.list().map(async (item) => {
        const { log } = item
        const hasLog = log !== null && (await stat(this.fileOf(log)).catch(() => null)) !== null
        return { ...withShownTitle(item), log: hasLog ? log : null }
      }),
    )
  }

  find(id: number): FailedVideo | undefined {
    return this.options.failed.list().find((item) => item.id === id)
  }

  /** Where a log is that an entry names, also after the app was closed. */
  logFile(log: string): string | undefined {
    return this.options.failed.list().some((item) => item.log === log)
      ? this.fileOf(log)
      : undefined
  }

  /** The download matters more than the list, so nothing here stops it. */
  add(video: { id: string; title: string }, choice: DownloadChoice, failure: Failure): void {
    try {
      const before = this.of(video.id)
      this.options.failed.add(video, choice, failure, this.since.get(video.id))
      this.since.delete(video.id)
      void this.noteEngine(video.id)
      this.options.settings.addEnd(failure.kind)
      if (before?.log !== failure.log) this.deleteLog(before?.log)
      void this.options.pictures.save(video.id)
    } catch {
      // The database could not be written.
    }
  }

  /** From now on it counts as tried with this version, however that ends. */
  tryWith(version: string, { videoId, failedAt }: FailedVideo): void {
    this.since.set(videoId, failedAt)
    this.options.failed.noteEngine(videoId, version)
  }

  /** Its title in the queue can be the name that the user gave it. */
  addQueued(item: DownloadChoice & Queued, failure: Failure): void {
    const { videoId: id, title, siteTitle = title, quality, subtitles } = item
    this.add({ id, title: siteTitle }, { quality, subtitles }, failure)
  }

  saved(videoId: string): void {
    this.solve(videoId)
    try {
      this.options.settings.addEnd('saved')
    } catch {
      // The database could not be written.
    }
  }

  /** The video was saved after all, or is known by another name now. */
  solve(videoId: string): void {
    try {
      const found = this.of(videoId)
      if (!found) return
      this.options.failed.remove(found.id)
      this.since.delete(videoId)
      this.deleteLog(found.log)
    } catch {
      // The database could not be written.
    }
  }

  /** Without a number, all of them. The logs stay until it is too late to have the entries back. */
  remove(which?: Which): Promise<FailedList> {
    this.removed.push(...this.options.failed.remove(which))
    return this.list()
  }

  restore(): void {
    for (const row of this.removed.splice(0)) {
      if (!this.options.failed.restore(row)) this.deleteLog(row['log'])
    }
  }

  forgetRemoved(): void {
    for (const row of this.removed.splice(0)) this.deleteLog(row['log'])
  }

  /** What failed with an older version may work with the next one. */
  private async noteEngine(videoId: string): Promise<void> {
    try {
      const { ytDlp } = await this.options.programs()
      this.options.failed.noteEngine(videoId, ytDlp.version)
    } catch {
      // Then it counts as not tried yet.
    }
  }

  private of(videoId: string): FailedVideo | undefined {
    return this.options.failed.list().find((item) => item.videoId === videoId)
  }

  private fileOf(log: string): string {
    return join(this.options.logFolder, log)
  }

  private deleteLog(log: unknown): void {
    if (typeof log === 'string') void rm(this.fileOf(log), { force: true }).catch(() => undefined)
  }
}
