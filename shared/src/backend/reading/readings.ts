import type { DetailsReply, RequestInput } from '@shared/api'
import type { Failure } from '@shared/failures'
import { siteOf } from '@shared/sites'
import { checkVideoLink } from '@shared/video-link'
import type { JobLog } from '@platform/job-log'
import type { Logs } from '../logs'
import type { BackendOptions } from '../options'
import { classifyFailure } from '../video/classify-failure'
import type { VideoDetails } from '../video/parse-details'
import type { ReadDetailsRun } from '../video/read-details'
import { readLink, type ReadLink } from './read-link'
import { videoForPage } from './video-for-page'

/** The answers for one 4K video can be a megabyte, so only the newest are kept. */
const KNOWN_VIDEOS = 10

/** What yt-dlp said about one video. */
export interface KnownVideo {
  details: VideoDetails
  infoJson: string
  readAt: number
}

/** Details that are being read for the page, or for a video that is saved without waiting. */
export interface Reading {
  videoId: string
  /** The queue needs it, so another link on the page does not end it. */
  isForQueue: boolean
  isStopped: boolean
  run?: ReadDetailsRun
  log: JobLog
  read: Promise<ReadLink | undefined>
}

export async function stopReading(reading: Reading): Promise<void> {
  reading.isStopped = true
  await reading.run?.stop()
}

/** Reads the details of videos, and remembers those that were read last. */
export class Readings {
  private pageReading: Reading | undefined
  private latestRead = 0
  /** The video that the page asked for last. */
  latestVideo: string | undefined
  private readonly known = new Map<string, KnownVideo>()

  constructor(
    private readonly options: Pick<BackendOptions, 'programs' | 'session' | 'pictures'>,
    private readonly logs: Logs,
    private readonly closing: AbortSignal,
  ) {}

  start({ id, url }: { id: string; url: string }, withoutSignIn?: boolean): Reading {
    const log = this.logs.open(id)
    const reading: Reading = {
      videoId: id,
      isForQueue: false,
      isStopped: false,
      log,
      read: readLink(this.options, {
        url,
        // The saved sign-in is for YouTube.
        withoutSignIn: withoutSignIn || siteOf(id) !== 'youtube',
        log,
        isWanted: () => !reading.isStopped && !this.closing.aborted,
        onRun: (run) => (reading.run = run),
      })
        .then((read) => {
          if (read?.result.status === 'ok') this.options.pictures.know(read.result.details)
          return read
        })
        .finally(() => log.close()),
    }
    return reading
  }

  /** The page shows one video, so a newer link replaces the one before. */
  async readForPage({ text, withoutSignIn }: RequestInput<'video:details'>): Promise<DetailsReply> {
    const link = checkVideoLink(text)
    const turn = ++this.latestRead
    if (this.pageReading && !this.pageReading.isForQueue) void stopReading(this.pageReading)
    this.pageReading = undefined
    if (!link.ok) return { status: 'rejected', message: link.message }
    this.latestVideo = link.id

    const reading = this.start(link, withoutSignIn)
    this.pageReading = reading
    const read = await reading.read
    if (!read || turn !== this.latestRead) return { status: 'replaced' }

    if (read.result.status !== 'ok') {
      const failure = await this.failure(read, reading)
      return turn === this.latestRead ? { status: 'failed', failure } : { status: 'replaced' }
    }
    const { details, infoJson } = read.result
    this.remember({ details, infoJson, readAt: Date.now() })
    return { status: 'ok', video: videoForPage(details, read.usedSession) }
  }

  /** Why a video could not be read. */
  async failure({ result, usedSession }: ReadLink, { videoId, log }: Reading): Promise<Failure> {
    if (result.status === 'ok') throw new Error('Nothing failed')
    const kind = result.status === 'not-supported' ? result.reason : classifyFailure(result.output)
    const failure = await this.logs.failure(kind, log, videoId)
    if (kind === 'bot-check' && siteOf(videoId) === 'youtube')
      failure.signIn = usedSession ? 'not-accepted' : 'none'
    return failure
  }

  find(videoId: string): KnownVideo | undefined {
    return this.known.get(videoId)
  }

  /** The reading for the page, if it is about this video and goes on. */
  forPage(videoId: string): Reading | undefined {
    const { pageReading } = this
    return pageReading?.videoId === videoId && !pageReading.isStopped ? pageReading : undefined
  }

  /** Stops the reading for the page, and its answer is not wanted any more. */
  async close(): Promise<void> {
    this.latestRead++
    if (this.pageReading) await stopReading(this.pageReading)
  }

  private remember(video: KnownVideo): void {
    // Deleted first, so that it becomes the newest one.
    this.known.delete(video.details.id)
    this.known.set(video.details.id, video)
    const [oldest] = this.known.keys()
    if (oldest && this.known.size > KNOWN_VIDEOS) this.known.delete(oldest)
  }
}
