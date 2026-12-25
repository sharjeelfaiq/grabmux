import type { DetailsReply, RequestInput } from '@shared/api'
import type { Failure } from '@shared/failures'
import { isStory, partOf, siteOf } from '@shared/sites'
import { checkVideoLink } from '@shared/video-link'
import type { JobLog } from '@platform/job-log'
import type { Logs } from '../logs'
import type { BackendOptions } from '../options'
import { classifyFailure } from '../video/classify-failure'
import type { DetailsResult, ReadVideo } from '../video/parse-details'
import type { ReadDetailsRun } from '../video/read-details'
import { readLink, type ReadLink } from './read-link'
import { videoForPage } from './video-for-page'

/** The answers for one 4K video can be a megabyte, so only the newest are kept. */
const KNOWN_VIDEOS = 10

/** What yt-dlp said about one video. */
export interface KnownVideo extends ReadVideo {
  readAt: number
}

/** The queue asks for one video of a post, but only the post has a link. */
function onlyPart(videoId: string, result: DetailsResult): DetailsResult {
  if (partOf(videoId) === undefined || result.status !== 'ok') return result
  const video = (result.post?.videos ?? [result]).find(({ details }) => details.id === videoId)
  return video
    ? { status: 'ok', details: video.details, infoJson: video.infoJson }
    : { status: 'not-supported', reason: 'no-video' }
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
    private readonly options: Pick<BackendOptions, 'programs' | 'sessions' | 'pictures'>,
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
        site: siteOf(id),
        withoutSignIn,
        log,
        isWanted: () => !reading.isStopped && !this.closing.aborted,
        onRun: (run) => (reading.run = run),
      })
        .then((read) => {
          const result = read && onlyPart(id, read.result)
          if (result?.status !== 'ok') return read && result && { ...read, result }
          for (const { details } of result.post?.videos ?? [result]) {
            this.options.pictures.know(details)
          }
          return { ...read!, result }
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
    const { details, infoJson, post } = read.result
    const videos = post?.videos ?? [{ details, infoJson }]
    for (const video of videos) this.remember({ ...video, readAt: Date.now() }, videos.length)
    const forPage = videos.map(({ details }) => videoForPage(details, read.usedSession))
    return {
      status: 'ok',
      video: forPage[0]!,
      ...(post && { post: { videos: forPage, photos: post.photos } }),
    }
  }

  /** Why a video could not be read. */
  async failure({ result, usedSession }: ReadLink, { videoId, log }: Reading): Promise<Failure> {
    if (result.status === 'ok') throw new Error('Nothing failed')
    const reason =
      result.status === 'not-supported' ? result.reason : classifyFailure(result.output)
    // yt-dlp says the same about a story that has ended.
    const kind = reason === 'sign-in' && isStory(videoId) ? 'story' : reason
    const failure = await this.logs.failure(kind, log, videoId)
    if (kind === 'story' || kind === (siteOf(videoId) === 'youtube' ? 'bot-check' : 'sign-in'))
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

  /** All videos of one post can be kept together. */
  private remember(video: KnownVideo, together: number): void {
    // Deleted first, so that it becomes the newest one.
    this.known.delete(video.details.id)
    this.known.set(video.details.id, video)
    const [oldest] = this.known.keys()
    if (oldest && this.known.size > Math.max(KNOWN_VIDEOS, together)) this.known.delete(oldest)
  }
}
