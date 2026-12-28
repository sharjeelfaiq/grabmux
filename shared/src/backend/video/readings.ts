import type { DetailsReply, RequestInput } from '@shared/api'
import type { Failure } from '@shared/facts/problems/failures'
import { hasSignIn, isStory, partOf, siteOf } from '@shared/facts/sites/sites'
import { checkAnyLink } from '@shared/facts/sites/untested-link'
import { checkVideoLink, linkTo } from '@shared/facts/sites/video-link'
import type { JobLog } from '@platform/job-log'
import { earlierBotCheck, forgetBotCheck } from '@shared/backend/sign-in/bot-checks'
import type { Logs } from '@shared/backend/problems/logs'
import type { BackendOptions } from '@shared/backend/options'
import { classifyFailure } from '@shared/backend/engines/classify-failure'
import type { DetailsResult, ReadVideo } from './parse-details'
import type { ReadDetailsRun } from './read-details'
import { readLink, type ReadLink } from './read-link'
import { videoForPage } from './video-for-page'

/** The answers for one 4K video can be a megabyte, so only the newest are kept. */
const KNOWN_VIDEOS = 10

/** The addresses of the streams stop working after some hours. */
const DETAILS_LAST_MS = 60 * 60 * 1000

/** What yt-dlp said about one video. */
export interface KnownVideo extends ReadVideo {
  readAt: number
  usedSession?: boolean
  /** A download with it has failed, so it may be the reason. */
  isDoubtful?: boolean
}

/** Whether a download can use it, so that the site is not asked once more. */
export const isFresh = ({ readAt, isDoubtful }: KnownVideo): boolean =>
  !isDoubtful && Date.now() - readAt <= DETAILS_LAST_MS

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
  /** For a download that is running. */
  private secondReading: Reading | undefined
  private latestRead = 0
  /** The video that the page asked for last. */
  latestVideo: string | undefined
  private readonly known = new Map<string, KnownVideo>()
  /** Read without a sign-in, so they are read again without one. */
  private readonly asGuest = new Set<string>()

  constructor(
    private readonly options: Pick<
      BackendOptions,
      'programs' | 'sessions' | 'settings' | 'pictures' | 'renewal'
    >,
    private readonly logs: Logs,
    private readonly closing: AbortSignal,
  ) {}

  start(
    { id, url }: { id: string; url: string },
    how?: Pick<RequestInput<'video:details'>, 'withoutSignIn' | 'password'> & {
      isPlanned?: boolean
    },
  ): Reading {
    if (how?.withoutSignIn) this.asGuest.add(id)
    else this.asGuest.delete(id)
    const log = this.logs.open(id)
    const reading: Reading = {
      videoId: id,
      isForQueue: false,
      isStopped: false,
      log,
      read: readLink(this.options, {
        url,
        site: siteOf(id),
        ...how,
        log,
        isWanted: () => !reading.isStopped && !this.closing.aborted,
        onRun: (run) => (reading.run = run),
      })
        .then((read) => {
          const result = read && onlyPart(id, read.result)
          if (result?.status !== 'ok') return read && result && { ...read, result }
          forgetBotCheck(this.options, siteOf(id))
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
  async readForPage(input: RequestInput<'video:details'>): Promise<DetailsReply> {
    const { text, withoutSignIn, password, goesOn, isUntested } = input
    const mayTry = isUntested && this.options.settings.get().untestedSites
    const link = mayTry ? checkAnyLink(text) : checkVideoLink(text)
    const turn = ++this.latestRead
    if (this.pageReading && !this.pageReading.isForQueue) void stopReading(this.pageReading)
    this.pageReading = undefined
    if (!link.ok) return { status: 'rejected', message: link.message }
    this.latestVideo = link.id
    const known = goesOn && this.fresh(link.id)
    if (known)
      return { status: 'ok', video: videoForPage(known.details, known.usedSession ?? false) }
    const failure = this.warning(link.id)
    if (failure) return { status: 'failed', failure }

    const reading = this.start(link, { withoutSignIn, password })
    this.pageReading = reading
    const read = await reading.read
    if (!read || turn !== this.latestRead) return { status: 'replaced' }

    if (read.result.status !== 'ok') {
      const { result } = read
      if (result.status === 'not-supported' && result.list) {
        return { status: 'list', link: result.list }
      }
      const failure = await this.failure(read, reading)
      return turn === this.latestRead ? { status: 'failed', failure } : { status: 'replaced' }
    }
    const { details, infoJson, post } = read.result
    const videos = post?.videos ?? [{ details, infoJson }]
    const { usedSession } = read
    for (const video of videos) {
      this.remember({ ...video, usedSession, readAt: Date.now() }, videos.length)
    }
    const forPage = videos.map(({ details }) => videoForPage(details, usedSession))
    return {
      status: 'ok',
      video: forPage[0]!,
      ...(post && { post: { ...post, videos: forPage } }),
    }
  }

  /** Reads a video once more, and answers with nothing if the site does not want that. */
  async again(videoId: string): Promise<string | undefined> {
    const found = await this.readAgain(videoId, (reading) => (this.secondReading = reading))
    return found && 'infoJson' in found ? found.infoJson : undefined
  }

  /** What is known about a video, or why it cannot be read. Nothing if that is not wanted any more. */
  async lookUp(
    videoId: string,
    wanted: AbortSignal,
  ): Promise<KnownVideo | { failure: Failure } | undefined> {
    let stop = () => {}
    const found =
      this.fresh(videoId) ??
      (await this.readAgain(videoId, (reading) => {
        stop = () => void stopReading(reading)
        if (wanted.aborted) stop()
        wanted.addEventListener('abort', stop, { once: true })
      }))
    wanted.removeEventListener('abort', stop)
    return wanted.aborted ? undefined : found
  }

  private async readAgain(videoId: string, onStart: (reading: Reading) => void) {
    const known = this.warning(videoId)
    if (known) return { failure: known }
    const withoutSignIn = this.asGuest.has(videoId)
    const reading = this.start({ id: videoId, url: linkTo(videoId) }, { withoutSignIn })
    onStart(reading)
    const read = await reading.read
    if (!read) return undefined
    const { result, usedSession } = read
    // Remembers a bot check, so that nobody asks once more.
    if (result.status !== 'ok') return { failure: await this.failure(read, reading) }
    const { details, infoJson } = result
    const video: KnownVideo = { details, infoJson, usedSession, readAt: Date.now() }
    this.remember(video)
    return video
  }

  /** What to show instead of reading this video, until the user wants to try it. */
  warning(videoId: string): Failure | undefined {
    return earlierBotCheck(this.options, siteOf(videoId))
  }

  /** Why a video could not be read. */
  async failure({ result, usedSession }: ReadLink, { videoId, log }: Reading): Promise<Failure> {
    if (result.status === 'ok') throw new Error('Nothing failed')
    const reason =
      result.status === 'not-supported' ? result.reason : classifyFailure(result.output)
    // yt-dlp says the same about a story that has ended.
    const kind = reason === 'sign-in' && isStory(videoId) ? 'story' : reason
    const failure = await this.logs.failure(kind, log, videoId)
    if (result.status === 'not-supported') failure.planned = result.planned
    const site = siteOf(videoId)
    const asks =
      kind === 'story' ||
      kind === 'age-check' ||
      kind === (site === 'youtube' ? 'bot-check' : 'sign-in')
    if (asks && hasSignIn(site)) failure.signIn = usedSession ? 'not-accepted' : 'none'
    return failure
  }

  find(videoId: string): KnownVideo | undefined {
    return this.known.get(videoId)
  }

  /** The same, if a download can still use it. */
  fresh(videoId: string): KnownVideo | undefined {
    const known = this.known.get(videoId)
    return known && isFresh(known) ? known : undefined
  }

  /** The reading for the page, if it is about this video and goes on. */
  forPage(videoId: string): Reading | undefined {
    const { pageReading } = this
    return pageReading?.videoId === videoId && !pageReading.isStopped ? pageReading : undefined
  }

  /** Stops the reading for the page, and its answer is not wanted any more. */
  async close(): Promise<void> {
    this.latestRead++
    for (const reading of [this.pageReading, this.secondReading]) {
      if (reading) await stopReading(reading)
    }
  }

  /** All videos of one post can be kept together. */
  remember(video: KnownVideo, together = 1): void {
    // Deleted first, so that it becomes the newest one.
    this.known.delete(video.details.id)
    this.known.set(video.details.id, video)
    const [oldest] = this.known.keys()
    if (oldest && this.known.size > Math.max(KNOWN_VIDEOS, together)) this.known.delete(oldest)
  }
}
