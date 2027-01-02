import type { RequestInput } from '@shared/api'
import type { BackendOptions } from '@shared/backend/options'
import { FollowLimits } from '@shared/backend/lists/follow-limits'
import { asGuest } from '@shared/backend/lists/list-answers'
import type { QualityChoice } from '@shared/facts/video/quality'
import { linkTo } from '@shared/facts/sites/video-link'
import type { Downloads } from '@shared/backend/downloads/downloads'
import type { DownloadChoice } from '@shared/backend/downloads/job'
import {
  isFresh,
  stopReading,
  type KnownVideo,
  type Reading,
  type Readings,
} from '@shared/backend/video/readings'
import { estimateDownload } from '@shared/backend/video/estimate-size'
import type { VideoDetails } from '@shared/backend/video/parse-details'
import type { QueueOutcome } from './queue-parts'
import type { SavedQueueItem } from './queue-store'
import type { QueuedDetails } from './queued-details'

interface Current {
  id: number
  cancelling: AbortController
  /** Stopped because the connection can cost data now. */
  isHeld?: boolean
  /** The user wants to go on with it later. */
  keepsFiles?: boolean
  stopReading?: () => Promise<void>
  jobId?: string
}

/** Reads and downloads the queued video whose turn it is. */
export class QueuedDownload {
  /** The one that is running or getting ready, or was the last. */
  private current: Current | undefined
  private readonly limits: FollowLimits
  /** Downloads that count for today, and groups that wait until the user wants them. */
  private readonly counted = new Set<number>()
  private readonly waiting = new Set<number>()

  constructor(
    private readonly options: Pick<BackendOptions, 'queue' | 'kept'>,
    private readonly readings: Readings,
    private readonly downloads: Downloads,
    private readonly details: QueuedDetails,
    /** Shows what was read, and answers with the quality that this video has. */
    private readonly describe: (item: SavedQueueItem, details: VideoDetails) => QualityChoice,
    private readonly closing: AbortSignal,
    /** The internet was lost. Answers whether this video waits until it is back. */
    private readonly mayWait: (videoId: string) => boolean,
  ) {
    this.limits = new FollowLimits(options.kept)
  }

  get id(): number | undefined {
    return this.current?.id
  }

  get jobId(): string | undefined {
    return this.current?.jobId
  }

  /** Calls onJob when progress reports begin. */
  async run(item: SavedQueueItem, onJob: (jobId: string) => void): Promise<QueueOutcome> {
    const cancelling = new AbortController()
    const { signal } = cancelling
    const current: Current = { id: item.id, cancelling }
    this.current = current
    this.details.begin(item.id)
    const found = await this.find(item, current)
    if ('result' in found) return current.isHeld && !signal.aborted ? { result: 'held' } : found
    if (current.isHeld) {
      this.details.keep(item.id, found.video)
      return { result: 'held' }
    }

    if (this.isTooMuch(item, found)) {
      this.details.keep(item.id, found.video)
      return { result: 'held', pausesList: true }
    }

    const place = this.options.queue.groups.placeOf(item)
    const choice = { ...found.choice, place, folder: this.details.folders.get(item.id) }
    const launched = await this.downloads.startInTurn(found.video, choice, signal)
    if (!launched) return { result: 'cancelled' }
    const { reply, done } = launched
    if (!reply.ok) {
      this.details.keep(item.id, found.video)
      const kinds = {
        'not-enough-space': 'disk-full',
        'file-too-large': 'file-too-large',
        'wrong-part': 'unknown',
        'cannot-record': 'live',
      } as const
      const { problem } = reply
      const kind = problem in kinds ? kinds[problem as keyof typeof kinds] : 'folder'
      return { result: 'failed', failure: { kind, log: null }, message: reply.message }
    }
    current.jobId = reply.jobId
    onJob(reply.jobId)
    // Cancelled while the save folder was being checked.
    if (signal.aborted) await this.downloads.stop(false)
    else if (current.isHeld) await this.downloads.stop(true)
    const event = await done
    if (event?.type === 'failed') {
      // The next try needs no new details then.
      if (isFresh(found.video)) this.details.keep(item.id, found.video)
      return { result: 'failed', failure: event.failure }
    }
    if (event?.type !== 'finished') {
      const waits = current.isHeld || (event?.type === 'cancelled' && event.waits)
      if (waits && !signal.aborted) {
        this.details.keep(item.id, found.video)
        return { result: 'held' }
      }
      return { result: 'cancelled', keptFiles: current.keepsFiles }
    }
    const { isHeldBack } = found.video.details
    const { subtitles, notes } = event
    return { result: 'saved', missingSubtitles: subtitles?.missing, isHeldBack, notes }
  }

  async cancel({ id, keepPartialFiles }: RequestInput<'queue:cancel'>): Promise<void> {
    const { current } = this
    if (current?.id !== id) return
    current.keepsFiles = keepPartialFiles
    current.cancelling.abort()
    await current.stopReading?.()
    const { jobId } = current
    if (jobId) await this.downloads.cancel({ jobId, keepPartialFiles })
  }

  /** Stops it for now. Its files stay, and it keeps its place. */
  async hold(): Promise<void> {
    const { current } = this
    if (!current) return
    current.isHeld = true
    if (current.jobId && this.downloads.current?.jobId === current.jobId) {
      await this.downloads.stop(true)
    }
  }

  async stopReading(): Promise<void> {
    await this.current?.stopReading?.()
  }

  /** What Grabmux saves without the user is read without a sign-in. */
  read(item: SavedQueueItem): Reading {
    const withoutSignIn = this.isByItself(item)
    return this.readings.start({ id: item.videoId, url: linkTo(item.videoId) }, { withoutSignIn })
  }

  /** Nobody asked for it in the window or on the screen. */
  isNotAsked(item: SavedQueueItem): true | undefined {
    return this.isByItself(item) || this.details.fromOutside.has(item.id) || undefined
  }

  private isByItself(item: SavedQueueItem): boolean {
    return this.followedList(item) !== null || this.details.byItself.has(item.videoId)
  }

  private followedList({ groupId }: SavedQueueItem): number | null {
    return this.options.queue.groups.followedList(groupId)
  }

  /** The user can still start a list for which today has no room. */
  private isTooMuch(
    item: SavedQueueItem,
    { video, choice }: { video: KnownVideo; choice: DownloadChoice },
  ): boolean {
    const { kept } = this.options
    const list = this.followedList(item)
    if (list === null || this.counted.has(item.id) || this.waiting.has(item.groupId!)) return false
    if (this.limits.takes(estimateDownload(video.details, choice.quality))) {
      this.counted.add(item.id)
      return false
    }
    this.waiting.add(item.groupId!)
    const follow = kept.follow(list)
    if (follow) kept.setFollow(list, { ...follow, waits: 'day-limit' })
    return true
  }

  /** Reads the video now, unless that was done a short time ago. */
  private async find(
    item: SavedQueueItem,
    current: Current,
  ): Promise<{ video: KnownVideo; choice: DownloadChoice } | QueueOutcome> {
    const known = this.details.take(item.id)
    if (known && isFresh(known)) {
      const { quality, subtitles } = item
      return { video: known, choice: { quality, subtitles } }
    }

    const { signal } = current.cancelling
    const started = this.details.takeReading(item.id)
    const onPage = started ? undefined : this.readings.fresh(item.videoId)
    const isByItself = this.isByItself(item)
    if (onPage && !(isByItself && onPage.usedSession)) {
      const quality = this.describe(item, onPage.details)
      return { video: onPage, choice: { quality, subtitles: item.subtitles } }
    }
    const reading = started ?? this.read(item)
    current.stopReading = () => stopReading(reading)
    if (this.closing.aborted || signal.aborted) await current.stopReading()
    const read = await reading.read
    if (!read || signal.aborted) return { result: 'cancelled' }
    const { result } = read
    if (result.status !== 'ok') {
      const failure = await this.readings.failure(read, reading)
      if (failure.kind === 'network') {
        if (this.mayWait(item.videoId)) return { result: 'held' }
        failure.kind = 'server'
      }
      return { result: 'failed', failure: isByItself ? asGuest(failure) : failure }
    }
    const quality = this.describe(item, result.details)
    const { details, infoJson } = result
    const video = { details, infoJson, usedSession: read.usedSession, readAt: Date.now() }
    // The user may stop it and go on later.
    this.readings.remember(video)
    return {
      video,
      choice: { quality, subtitles: item.subtitles },
    }
  }
}
