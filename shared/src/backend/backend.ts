import { randomUUID } from 'node:crypto'
import { readFile, rm } from 'node:fs/promises'
import { basename, dirname, join } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { isDeepStrictEqual } from 'node:util'
import type {
  CopiedLinks,
  About,
  AppUpdateStatus,
  DetailsReply,
  DownloadEvent,
  HistoryList,
  LicenceName,
  QueueAddLinksReply,
  QueueAddReply,
  QueueSaveReply,
  QueueState,
  RequestInput,
  RequestName,
  RequestOutput,
  SessionReply,
  Settings,
  SettingsReply,
  StartReply,
  UnfinishedList,
} from '@shared/api'
import { MAX_CLIPBOARD } from '@shared/api'
import { FEEDBACK_PAGE, REPORT_PAGE } from '@shared/app-info'
import { FAILURES, type Failure, type FailureKind } from '@shared/failures'
import { withContainer, type QualityChoice } from '@shared/quality'
import type { SubtitleChoice, SubtitleTrack } from '@shared/subtitles'
import type { Theme } from '@shared/theme'
import { checkVideoLink } from '@shared/video-link'
import { JobLog } from '@platform/job-log'
import { checkSaveFolder, saveFolderExists, savedBytes } from '@platform/saving'
import { SYSTEM } from '@platform/system'
import type { AppUpdates } from './app-updates'
import { toBase64 } from './base64'
import type { HistoryStore } from './database/history'
import type { PictureStore } from './database/pictures'
import type { SettingsStore } from './database/settings'
import type { UnfinishedDownload, UnfinishedStore } from './database/unfinished'
import type { Programs } from './engines/programs'
import type { EngineUpdates } from './engines/updates'
import { engineLine } from './engines/version'
import { EXTENSION_PAGES } from './session/extensions'
import type { SessionStore } from './session/session-store'
import type { OutageNotice } from './outage-notice'
import { downloadNotice, queueNotice, type Notice } from './notices'
import { DownloadQueue, type QueueOutcome } from './queue/download-queue'
import type { QueueStore, SavedQueueItem } from './queue/queue-store'
import { classifyFailure } from './video/classify-failure'
import { downloadSettings, type DownloadSettings } from './video/download-settings'
import { ProgressTracker } from './video/progress'
import { downloadVideo, failureKind, type DownloadRun } from './video/download-video'
import { findWorkFiles } from './video/fetch-streams'
import {
  bestAudio,
  estimateSpaceNeeded,
  listCompatible,
  listQualities,
  usableQuality,
} from './video/qualities'
import {
  readDetails,
  type DetailsResult,
  type ReadDetailsRun,
  type VideoDetails,
} from './video/read-details'
import { folderExists, sizeOf } from './video/folders'
import { isInside } from './video/work-folder'

export interface EngineInfo {
  name: About['programs'][number]['name']
  title: string
  /** The version that came with Grabmux. */
  version: string
  licence: string
  /** Where the version in use is known. */
  program?: keyof Programs
}

export interface BackendOptions {
  programs: () => Promise<Programs>
  settings: SettingsStore
  queue: QueueStore
  unfinished: UnfinishedStore
  history: HistoryStore
  pictures: PictureStore
  /** Shows the window in light or dark colours. */
  applyTheme: (theme: Theme) => void
  /** Only where Grabmux can hear about a copied link at once. */
  applyCopiedLinks?: (choice: CopiedLinks) => void
  version: string
  appUpdates: AppUpdates
  /** Android asks the user first, and ends Grabmux itself if the answer is yes. */
  systemEndsApp?: boolean
  /** The programs that download videos, for the page About. */
  engines: readonly EngineInfo[]
  licenceFiles: Partial<Record<LicenceName, string>>
  updates: EngineUpdates
  session: SessionStore
  outage: OutageNotice
  /** Shows the file picker of the system for a cookie file. Null when the user closes it. */
  pickSessionFile: () => Promise<string | null>
  /** Opens a file in its usual program. Answers with a problem, or ''. */
  openFile: (file: string) => Promise<string>
  /** Opens a web page in the user's browser. Only for addresses in Grabmux's own code. */
  openPage: (address: string) => Promise<void>
  showInFolder: (file: string) => void
  /** The video that another program asked for. Null when there is none, or it was taken. */
  takeLink: () => string | null
  readClipboard: () => Promise<string>
  /** What another app copied since the last time. Null if there is nothing new. */
  readNewCopy: () => Promise<string | null>
  writeClipboard: (text: string) => Promise<void>
  /** Shows the folder picker of the system. Null when the user closes it. */
  pickFolder: (current: string) => Promise<string | null>
  logFolder: string
  /** Folders that are deleted together with Grabmux, so no video may go there. */
  ownFolders: readonly string[]
  /** Replaces the waiting times after a lost connection in tests. */
  retrySleep?: string
  send: (event: DownloadEvent) => void
  sendQueue: (queue: QueueState) => void
  /** Hears whether there is work that the system must not interrupt by going to sleep. */
  keepAwake: (hasWork: boolean) => void
  /** Tells the user outside the window that something has ended. */
  notify: (notice: Notice) => void
}

const REPORT_EVERY_MS = 500
/** YouTube's stream addresses stop working after some hours. */
const DETAILS_LAST_MS = 60 * 60 * 1000
/** The answers for one 4K video can be a megabyte, so only the newest are kept. */
const KNOWN_VIDEOS = 10
const REMOVE = { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }

const BUSY: StartReply = {
  ok: false,
  problem: 'busy',
  message: 'Another download is still running.',
}

/** What yt-dlp said about one video. */
interface KnownVideo {
  details: VideoDetails
  infoJson: string
  readAt: number
}

interface ReadLink {
  result: DetailsResult
  usedSession: boolean
}

/** Details that are being read for the page, or for a video that is saved without waiting. */
interface Reading {
  videoId: string
  /** The queue needs it, so another link on the page does not end it. */
  isForQueue: boolean
  isStopped: boolean
  run?: ReadDetailsRun
  log: JobLog
  read: Promise<ReadLink | undefined>
}

/** What is needed to run a download, and to go on with it later. */
interface Job {
  quality: QualityChoice
  subtitles?: SubtitleChoice
  details: VideoDetails
  infoJson: string
  settings: DownloadSettings
  saveFolder: string
  workFolder?: string
  mergeOnly?: boolean
}

interface DownloadChoice {
  quality: QualityChoice
  subtitles?: SubtitleChoice
}

/** The answer for the window, and the end of the download if it started. */
interface Launched {
  reply: StartReply
  done?: Promise<DownloadEvent>
}
const refused = (reply: StartReply): Launched => ({ reply })

interface ActiveDownload {
  jobId: string
  title: string
  run: DownloadRun
  /** Where its partial files are, once that is known. */
  workFolder?: string
  /** Ends with the event that was sent to the window. */
  done: Promise<DownloadEvent>
  keepPartialFiles: boolean
}

async function stopReading(reading: Reading): Promise<void> {
  reading.isStopped = true
  await reading.run?.stop()
}

type Handlers = { [N in RequestName]: (input: RequestInput<N>) => Promise<RequestOutput<N>> }

/** Does the work behind every request from the window. */
export class Backend implements Handlers {
  /** For the page. */
  private reading: Reading | undefined
  private latestRead = 0
  /** The video that the page asked for last. */
  private latestVideo: string | undefined
  /** The videos whose details were read last, by video. */
  private readonly known = new Map<string, KnownVideo>()
  private active: ActiveDownload | undefined
  private readonly saved = new Map<string, string>()
  private readonly logs = new Map<string, string>()
  /** Failed jobs whose streams were kept, by job. */
  private readonly mergeable = new Map<string, Job>()
  private readonly queue: DownloadQueue
  /** The queued download that is running or getting ready. */
  private queued:
    | { id: number; cancelling: AbortController; stopReading?: () => Promise<void>; jobId?: string }
    | undefined
  /** Details of queued videos that were read before they were added. */
  private readonly queuedDetails = new Map<number, KnownVideo>()
  /** Those that are still being read, by queue item. */
  private readonly queuedReadings = new Map<number, Reading>()
  private starting = false
  private closing = false

  constructor(private readonly options: BackendOptions) {
    this.queue = new DownloadQueue(
      options.queue,
      (item, onJob) => this.runQueued(item, onJob),
      (state) => {
        this.updateAwake()
        options.sendQueue(state)
      },
      (run) => this.notify(queueNotice(run)),
    )
    options.pictures.prune()
  }

  async 'link:check'({ text }: { text: string }) {
    return checkVideoLink(text)
  }

  async 'link:take'() {
    return Promise.resolve(this.options.takeLink())
  }

  async 'video:details'({ text }: { text: string }): Promise<DetailsReply> {
    const link = checkVideoLink(text)
    const turn = ++this.latestRead
    if (this.reading && !this.reading.isForQueue) void stopReading(this.reading)
    this.reading = undefined
    if (!link.ok) return { status: 'rejected', message: link.message }
    this.latestVideo = link.id

    const reading = this.startReading(link)
    this.reading = reading
    const { log } = reading
    const read = await reading.read
    if (!read || turn !== this.latestRead) return { status: 'replaced' }

    const { result } = read
    if (result.status !== 'ok') {
      const failure = await this.readFailure(result, read.usedSession, log)
      return turn === this.latestRead ? { status: 'failed', failure } : { status: 'replaced' }
    }
    const { details, infoJson } = result
    this.remember({ details, infoJson, readAt: Date.now() })
    return {
      status: 'ok',
      video: {
        id: details.id,
        title: details.title,
        channel: details.channel,
        durationSeconds: details.durationSeconds,
        thumbnailUrl: details.thumbnailUrl,
        qualities: listQualities(details),
        isPartlyProtected: details.isPartlyProtected,
        compatible: listCompatible(details)[0] ?? null,
        audio: bestAudio(details),
        audioM4a: bestAudio(details, 'm4a'),
        subtitles: details.subtitles,
      },
    }
  }

  private startReading({ id, url }: { id: string; url: string }): Reading {
    const log = this.openLog(id)
    const reading: Reading = {
      videoId: id,
      isForQueue: false,
      isStopped: false,
      log,
      read: this.readLink(
        url,
        log,
        () => !reading.isStopped && !this.closing,
        (run) => (reading.run = run),
      ).finally(() => log.close()),
    }
    return reading
  }

  private remember(video: KnownVideo): void {
    // Deleted first, so that it becomes the newest one.
    this.known.delete(video.details.id)
    this.known.set(video.details.id, video)
    const [oldest] = this.known.keys()
    if (oldest && this.known.size > KNOWN_VIDEOS) this.known.delete(oldest)
  }

  /** Answers with nothing if the details are not wanted any more. */
  private async readLink(
    url: string,
    log: JobLog,
    isWanted: () => boolean,
    onRun: (run: ReadDetailsRun) => void,
  ): Promise<ReadLink | undefined> {
    let usedSession = false
    try {
      const programs = await this.options.programs()
      if (!isWanted()) return undefined
      log.write(engineLine(programs.ytDlp.version))
      return await this.options.session.use(async (cookieFile) => {
        // Another link may have arrived while the sign-in was being read.
        if (!isWanted()) return undefined
        usedSession = cookieFile !== undefined
        const run = readDetails(cookieFile ? signedIn(programs, cookieFile) : programs, url, log)
        onRun(run)
        const result = await run.result
        // The download itself comes from media servers that never see the sign-in.
        return cookieFile && result.status === 'ok'
          ? { usedSession, result: { ...result, infoJson: withoutCookies(result.infoJson) } }
          : { usedSession, result }
      })
    } catch (error) {
      const output = errorText(error)
      log.write(output)
      return { usedSession, result: { status: 'failed', output } }
    }
  }

  private async readFailure(
    result: Exclude<DetailsResult, { status: 'ok' }>,
    usedSession: boolean,
    log: JobLog,
  ): Promise<Failure> {
    const kind = result.status === 'not-supported' ? result.reason : classifyFailure(result.output)
    const failure = await this.failure(kind, log)
    if (kind === 'bot-check') failure.signIn = usedSession ? 'not-accepted' : 'none'
    return failure
  }

  async 'queue:get'(): Promise<QueueState> {
    return Promise.resolve(this.queue.state())
  }

  async 'queue:add'({
    videoId,
    quality,
    subtitles,
  }: RequestInput<'queue:add'>): Promise<QueueAddReply> {
    const known = this.known.get(videoId)
    if (!known) return Promise.resolve({ ok: false, message: 'Paste the link again.' })
    this.queuedDetails.set(this.queue.add(known.details, quality, subtitles), known)
    void this.options.pictures.save(videoId)
    return Promise.resolve({ ok: true, queue: this.queue.state() })
  }

  async 'queue:add-links'({ links }: RequestInput<'queue:add-links'>): Promise<QueueAddLinksReply> {
    const { defaultQuality, defaultContainer } = this.options.settings.get()
    const present = new Set(
      this.queue
        .state()
        .items.filter(({ state }) => /waiting|running/.test(state))
        .map(({ videoId }) => videoId),
    )
    // By video, so that each one is added once.
    const wanted = new Map(
      links.map(checkVideoLink).flatMap((link) => (link.ok ? [[link.id, link.url]] : [])),
    )
    // The link stands in for the title until the video is read.
    const videos = [...wanted]
      .filter(([id]) => !present.has(id))
      .map(([id, title]) => ({ id, title }))
    if (videos.length > 0) {
      this.queue.addAll(videos, withContainer(defaultQuality, defaultContainer))
    }
    const added = videos.length
    return Promise.resolve({ queue: this.queue.state(), added, repeated: wanted.size - added })
  }

  async 'queue:save-link'({ link }: RequestInput<'queue:save-link'>): Promise<QueueSaveReply> {
    const checked = checkVideoLink(link)
    if (!checked.ok) throw new Error(checked.message)
    const { id: videoId, url } = checked
    const answer = (outcome: QueueSaveReply['outcome']) =>
      Promise.resolve({ queue: this.queue.state(), outcome })

    const { items } = this.queue.state()
    const present = items.find(
      (item) => item.videoId === videoId && /waiting|running/.test(item.state),
    )
    if (present && (present.state === 'running' || present.isStarted)) return answer('present')

    const isBusy = this.isDownloading
    const { defaultQuality, defaultContainer } = this.options.settings.get()
    const known = this.known.get(videoId)
    const id =
      present?.id ??
      // The link stands in for the title until the video is read.
      this.queue.add(
        { id: videoId, title: known?.details.title ?? url },
        withContainer(defaultQuality, defaultContainer),
      )
    const { reading } = this
    if (reading?.videoId === videoId && !reading.isStopped && !this.queuedDetails.has(id)) {
      reading.isForQueue = true
      this.queuedReadings.set(id, reading)
      void this.describeWhenRead(id, reading)
    }
    this.queue.startOnly(id)
    return answer(isBusy ? 'waiting' : 'started')
  }

  /** The title and the picture appear also while another video is being saved. */
  private async describeWhenRead(id: number, reading: Reading): Promise<void> {
    const read = await reading.read
    // It may have been taken out, or its turn may have come.
    if (this.queuedReadings.get(id) !== reading || read?.result.status !== 'ok') return
    this.queuedReadings.delete(id)
    const { details, infoJson } = read.result
    const item = this.queue.state().items.find((item) => item.id === id)
    if (!item) return
    this.queuedDetails.set(id, { details, infoJson, readAt: Date.now() })
    this.describe(item, details)
  }

  /** Answers with the quality that this video has. */
  private describe({ id, quality }: SavedQueueItem, details: VideoDetails): QualityChoice {
    const usable = usableQuality(quality, details, this.options.settings.get().defaultContainer)
    void this.options.pictures.save(details.id)
    this.queue.describe(id, details.title, usable)
    return usable
  }

  async 'queue:start'(): Promise<QueueState> {
    this.queue.start()
    return Promise.resolve(this.queue.state())
  }

  async 'queue:move'({ id, to }: RequestInput<'queue:move'>): Promise<QueueState> {
    this.queue.move(id, to)
    return Promise.resolve(this.queue.state())
  }

  async 'queue:remove'({ id }: RequestInput<'queue:remove'>): Promise<QueueState> {
    if (this.queue.remove(id)) {
      this.queuedDetails.delete(id)
      const reading = this.queuedReadings.get(id)
      this.queuedReadings.delete(id)
      if (reading) void stopReading(reading)
      this.options.pictures.prune()
    }
    return Promise.resolve(this.queue.state())
  }

  async 'queue:retry'({ id }: RequestInput<'queue:retry'>): Promise<QueueState> {
    this.queue.retry(id)
    return Promise.resolve(this.queue.state())
  }

  async 'queue:cancel'({
    id,
    keepPartialFiles,
  }: RequestInput<'queue:cancel'>): Promise<QueueState> {
    const { queued } = this
    if (queued?.id === id) {
      queued.cancelling.abort()
      await queued.stopReading?.()
      if (queued.jobId) await this['download:cancel']({ jobId: queued.jobId, keepPartialFiles })
    }
    return this.queue.state()
  }

  private async runQueued(
    item: SavedQueueItem,
    onJob: (jobId: string) => void,
  ): Promise<QueueOutcome> {
    const cancelling = new AbortController()
    const { signal } = cancelling
    const queued: NonNullable<typeof this.queued> = { id: item.id, cancelling }
    this.queued = queued
    let choice: DownloadChoice = item
    let video = this.queuedDetails.get(item.id)
    this.queuedDetails.delete(item.id)
    if (!video || Date.now() - video.readAt > DETAILS_LAST_MS) {
      const url = `https://www.youtube.com/watch?v=${item.videoId}`
      const reading =
        this.queuedReadings.get(item.id) ?? this.startReading({ id: item.videoId, url })
      this.queuedReadings.delete(item.id)
      queued.stopReading = () => stopReading(reading)
      if (this.closing || signal.aborted) await queued.stopReading()
      const read = await reading.read
      if (!read || signal.aborted) return { result: 'cancelled' }
      const { result, usedSession } = read
      if (result.status !== 'ok') {
        const failure = await this.readFailure(result, usedSession, reading.log)
        return { result: 'failed', failure }
      }
      video = { ...result, readAt: Date.now() }
      choice = { quality: this.describe(item, video.details), subtitles: item.subtitles }
    }

    const launched = await this.startInTurn(video, choice, signal)
    if (!launched) return { result: 'cancelled' }
    const { reply, done } = launched
    if (!reply.ok) {
      const kind = reply.problem === 'not-enough-space' ? 'disk-full' : 'folder'
      return { result: 'failed', failure: { kind, log: null }, message: reply.message }
    }
    queued.jobId = reply.jobId
    onJob(reply.jobId)
    // Cancelled while the save folder was being checked.
    if (signal.aborted) await this.stopDownload(false)
    const event = await done
    if (event?.type === 'failed') return { result: 'failed', failure: event.failure }
    if (event?.type !== 'finished') return { result: 'cancelled' }
    return { result: 'saved', missingSubtitles: event.subtitles?.missing }
  }

  /** A download that was started without the queue goes first. */
  private async startInTurn(
    video: KnownVideo,
    choice: DownloadChoice,
    signal: AbortSignal,
  ): Promise<Launched | undefined> {
    const cancelled = new Promise<void>((done) => signal.addEventListener('abort', () => done()))
    for (;;) {
      await Promise.race([this.active?.done, cancelled])
      if (signal.aborted) return undefined
      const launched = await this.oneAtATime(() => this.start(video, choice))
      const { reply } = launched
      if (reply.ok || reply.problem !== 'busy' || this.closing) return launched
      await sleep(100)
    }
  }

  async 'download:start'(input: RequestInput<'download:start'>): Promise<StartReply> {
    const known = this.known.get(input.videoId)
    if (!known) {
      return { ok: false, problem: 'details-missing', message: 'Paste the link again.' }
    }
    return (await this.oneAtATime(() => this.start(known, input))).reply
  }

  async 'download:merge-again'({
    jobId,
  }: RequestInput<'download:merge-again'>): Promise<StartReply> {
    const launched = await this.oneAtATime(async () => {
      const job = this.mergeable.get(jobId)
      if (!job?.workFolder || !(await folderExists(job.workFolder))) {
        const message = 'The downloaded files are gone. Download the video again.'
        return refused({ ok: false, problem: 'files-missing', message })
      }
      const check = await checkSaveFolder(
        job.saveFolder,
        await sizeOf(job.workFolder),
        this.options.ownFolders,
      )
      if (!check.ok) return refused(check)
      this.mergeable.delete(jobId)
      return this.launch({ ...job, mergeOnly: true }, [])
    })
    return launched.reply
  }

  async 'download:delete-files'({ jobId }: RequestInput<'download:delete-files'>): Promise<null> {
    const folder = this.mergeable.get(jobId)?.workFolder
    this.mergeable.delete(jobId)
    if (folder) await this.discard(folder)
    return null
  }

  /** The entry goes last, so files that could not be deleted can be deleted later. */
  private async discard(workFolder: string): Promise<void> {
    await rm(workFolder, REMOVE)
    this.options.unfinished.forget(workFolder)
  }

  async 'unfinished:get'(): Promise<UnfinishedList> {
    const queued = this.queue.state().items.filter(({ state }) => /waiting|running/.test(state))
    const isQueued = ({ videoId, quality }: UnfinishedDownload) =>
      queued.some((item) => item.videoId === videoId && isDeepStrictEqual(item.quality, quality))
    const list: UnfinishedList = []
    for (const item of this.options.unfinished.list()) {
      const { folder, ...shown } = item
      if (folder === this.active?.workFolder || isQueued(item)) continue
      const bytes = await sizeOf(folder).catch(() => null)
      if (bytes !== null) list.push({ ...shown, bytes })
      // If the save folder is missing too, its drive may only be unplugged.
      else if (await folderExists(dirname(folder))) this.options.unfinished.forget(folder)
    }
    return list
  }

  async 'unfinished:delete'({ id }: RequestInput<'unfinished:delete'>): Promise<UnfinishedList> {
    const item = this.options.unfinished.list().find((item) => item.id === id)
    if (item && item.folder !== this.active?.workFolder) await this.discard(item.folder)
    return this['unfinished:get']()
  }

  private async oneAtATime(start: () => Promise<Launched>): Promise<Launched> {
    if (this.active || this.starting) return refused(BUSY)
    this.starting = true
    try {
      return await start()
    } finally {
      this.starting = false
    }
  }

  private async start(
    { details, infoJson }: KnownVideo,
    { quality, subtitles }: DownloadChoice,
  ): Promise<Launched> {
    const settings = downloadSettings(
      quality,
      listQualities(details).map((quality) => quality.resolution),
    )
    const { saveFolder } = this.options.settings.get()
    const earlier = this.options.unfinished.find(details.id, quality)?.folder
    const workFolder = earlier && (await folderExists(earlier)) ? earlier : undefined
    const needed = estimateSpaceNeeded(details, quality)
    const present = workFolder && isInside(workFolder, saveFolder) ? await sizeOf(workFolder) : 0
    const check = await checkSaveFolder(
      saveFolder,
      needed && Math.max(0, needed - present),
      this.options.ownFolders,
    )
    if (!check.ok) return refused(check)
    const warnings = [settings.message, check.warning].filter((text) => text !== undefined)
    return this.launch(
      { quality, subtitles, details, infoJson, settings, saveFolder, workFolder },
      warnings,
    )
  }

  private async launch(job: Job, warnings: string[]): Promise<Launched> {
    const programs = await this.options.programs()
    if (this.closing) return refused(BUSY)

    const jobId = randomUUID()
    const log = this.openLog(jobId)
    log.write(engineLine(programs.ytDlp.version))
    const tracker = new ProgressTracker(job.details)
    const report = () => this.options.send({ type: 'progress', jobId, progress: tracker.current })
    const active: { workFolder?: string } = { workFolder: job.workFolder }
    const run = downloadVideo({
      ...job,
      programs,
      video: job.details,
      subtitles: job.subtitles && {
        tracks: findTracks(job.details, job.subtitles),
        // A file with only sound has no picture to show them on.
        embed: job.subtitles.embed && job.quality.kind !== 'audio',
      },
      retrySleep: this.options.retrySleep,
      log,
      onLine: (line) => {
        if (tracker.read(line)) report()
      },
      onWorkFolder: (folder) => {
        active.workFolder = folder
        const { quality, subtitles } = job
        const { id: videoId, title } = job.details
        this.options.unfinished.save({ videoId, title, quality, subtitles, folder })
      },
      onRestart: (reason) => {
        tracker.restart(reason)
        report()
      },
      onChecking: () => {
        tracker.checking()
        report()
      },
      onSubtitles: () => {
        tracker.savingSubtitles()
        report()
      },
    })
    if (job.mergeOnly) tracker.merging()
    const timer = setInterval(report, REPORT_EVERY_MS)
    const done = this.finish(jobId, job, run, log, timer)
    const { title } = job.details
    this.active = Object.assign(active, { jobId, title, run, done, keepPartialFiles: true })
    this.updateAwake()
    return { reply: { ok: true, jobId, warnings }, done }
  }

  async 'download:cancel'(input: RequestInput<'download:cancel'>): Promise<null> {
    if (this.active?.jobId === input.jobId) await this.stopDownload(input.keepPartialFiles)
    return null
  }

  /** The title of the video that is being saved now. */
  get currentTitle(): string | undefined {
    return (
      this.active?.title ?? this.queue.state().items.find(({ state }) => state === 'running')?.title
    )
  }

  /** Stops the running download, and the queue goes on. Partial files stay. */
  async cancelCurrent(): Promise<void> {
    const { queued, active } = this
    // A download that was started without the queue goes first.
    const isQueued = this.queue.isRunning && (!active || active.jobId === queued?.jobId)
    if (queued && isQueued) await this['queue:cancel']({ id: queued.id, keepPartialFiles: true })
    else await this.stopDownload(true)
  }

  get isDownloading(): boolean {
    return this.active !== undefined || this.queue.isRunning
  }

  private notify(notice: Notice | undefined): void {
    if (notice && this.options.settings.get().notifications) this.options.notify(notice)
  }

  /** Called after everything that can start or end a download. */
  private updateAwake(): void {
    this.options.keepAwake(this.isDownloading && !this.closing)
  }

  /** Stops every outside program for good. Partial files stay, so they can be resumed. */
  async stopEverything(): Promise<void> {
    this.closing = true
    this.latestRead++
    this.queue.close()
    await Promise.all([
      ...[this.reading, ...this.queuedReadings.values()].map((one) => one && stopReading(one)),
      this.queued?.stopReading?.(),
      this.stopDownload(true),
    ])
    this.updateAwake()
    await this.options.session.cleanUp().catch(() => undefined)
  }

  private async stopDownload(keepPartialFiles: boolean): Promise<void> {
    if (!this.active) return
    this.active.keepPartialFiles = keepPartialFiles
    const { run, done } = this.active
    await run.stop()
    await done
  }

  async 'download:open'({ jobId, action }: RequestInput<'download:open'>): Promise<string | null> {
    return this.openSaved(this.saved.get(jobId), action)
  }

  async 'history:get'(): Promise<HistoryList> {
    return Promise.all(
      this.options.history
        .list()
        .map(async (item) => ({ ...item, isMissing: (await savedBytes(item.file)) === null })),
    )
  }

  async 'history:open'({ id, action }: RequestInput<'history:open'>): Promise<string | null> {
    return this.openSaved(this.options.history.list().find((item) => item.id === id)?.file, action)
  }

  async 'history:remove'({ id }: RequestInput<'history:remove'>): Promise<HistoryList> {
    this.options.history.remove(id)
    this.options.pictures.prune()
    return this['history:get']()
  }

  async 'history:clear'(): Promise<HistoryList> {
    this.options.history.clear()
    this.options.pictures.prune()
    return this['history:get']()
  }

  async 'picture:get'({ videoId }: RequestInput<'picture:get'>): Promise<string | null> {
    const jpeg = await this.options.pictures.get(videoId)
    return jpeg && `data:image/jpeg;base64,${toBase64(jpeg)}`
  }

  private async openSaved(
    file: string | undefined,
    action: 'open' | 'show',
  ): Promise<string | null> {
    if (!file || (await savedBytes(file)) === null) return 'The file was moved, renamed or deleted.'
    if (action === 'show') {
      this.options.showInFolder(file)
      return null
    }
    const problem = await this.options.openFile(file)
    return problem ? `${SYSTEM} could not open this file. Try Show in folder.` : null
  }

  async 'log:show'({ log, action }: RequestInput<'log:show'>): Promise<string | null> {
    const file = this.logs.get(log)
    const text = file && (await readFile(file, 'utf8').catch(() => undefined))
    if (!file || text === undefined) return 'The log was moved or deleted.'
    if (action === 'copy') {
      await this.options.writeClipboard(text)
      return null
    }
    return (await this.options.openFile(file)) ? `${SYSTEM} could not open the log. Copy it.` : null
  }

  async 'clipboard:read'() {
    return (await this.options.readClipboard()).slice(0, MAX_CLIPBOARD)
  }

  async 'clipboard:take-link'() {
    // The clipboard is private. Without the user's confirmation or against the setting, it is not
    // even read, and anything but a video link is forgotten here.
    const { copiedLinks, noticeRead } = this.options.settings.get()
    if (copiedLinks === 'off' || !noticeRead) return null
    const link = checkVideoLink((await this.options.readNewCopy()) ?? '')
    return link.ok && link.id !== this.latestVideo ? link.url : null
  }

  async 'settings:get'() {
    return withFolderState(this.options.settings.get())
  }

  async 'settings:set'(input: RequestInput<'settings:set'>) {
    const settings = this.options.settings.set(input)
    this.options.applyTheme(settings.theme)
    this.options.applyCopiedLinks?.(settings.copiedLinks)
    return withFolderState(settings)
  }

  async 'about:get'(): Promise<About> {
    // The page also works when a program is missing. Then it shows what came with the app.
    const programs = await this.options.programs().catch(() => undefined)
    return {
      version: this.options.version,
      programs: this.options.engines.map(({ name, title, version, licence, program }) => ({
        name,
        title,
        version: (program && programs?.[program].version) ?? version,
        licence,
      })),
    }
  }

  async 'licence:open'({ name }: RequestInput<'licence:open'>): Promise<string | null> {
    const file = this.options.licenceFiles[name]
    const problem = !file || (await this.options.openFile(file))
    return problem
      ? `${SYSTEM} could not open this text. Install Grabmux again to repair it.`
      : null
  }

  async 'app-update:get'(): Promise<AppUpdateStatus> {
    return Promise.resolve(this.options.appUpdates.status())
  }

  async 'app-update:check'(): Promise<AppUpdateStatus> {
    return this.options.appUpdates.check()
  }

  async 'app-update:download'(): Promise<AppUpdateStatus> {
    return this.options.appUpdates.download()
  }

  async 'app-update:install'(): Promise<AppUpdateStatus> {
    const { appUpdates } = this.options
    if (this.isDownloading || this.starting) {
      const problem = 'A video is downloading. Install the new version when it has finished.'
      return { ...appUpdates.status(), problem }
    }
    if (appUpdates.status().isReady) {
      // Nothing can start any more, so the restart cannot stop a download.
      if (!this.options.systemEndsApp) await this.stopEverything()
      await appUpdates.install()
    }
    return appUpdates.status()
  }

  async 'engines:get'() {
    return this.options.updates.status()
  }

  async 'engines:check'() {
    return this.options.updates.check()
  }

  async 'engines:install'() {
    return this.options.updates.install()
  }

  async 'engines:use-previous'({ name }: RequestInput<'engines:use-previous'>) {
    return this.options.updates.usePrevious(name)
  }

  async 'engines:use-channel'({ channel }: RequestInput<'engines:use-channel'>) {
    return this.options.updates.useChannel(channel)
  }

  async 'session:get'(): Promise<SessionReply> {
    return { isSaved: await this.options.session.isSaved(), isAdded: false, problem: null }
  }

  async 'session:add'(): Promise<SessionReply> {
    const file = await this.options.pickSessionFile()
    const problem = file ? await this.options.session.add(file) : null
    const isAdded = file !== null && problem === null
    return { isSaved: await this.options.session.isSaved(), isAdded, problem }
  }

  async 'session:delete'(): Promise<SessionReply> {
    await this.options.session.delete()
    return this['session:get']()
  }

  async 'session:open-extension'({
    browser,
  }: RequestInput<'session:open-extension'>): Promise<string | null> {
    return this.openInBrowser(EXTENSION_PAGES[browser])
  }

  async 'outage:get'() {
    return this.options.outage.get()
  }

  async 'outage:close'({ id }: RequestInput<'outage:close'>): Promise<null> {
    this.options.outage.close(id)
    return Promise.resolve(null)
  }

  async 'feedback:open'(): Promise<string | null> {
    return this.openInBrowser(FEEDBACK_PAGE)
  }

  async 'report:open'(): Promise<string | null> {
    return REPORT_PAGE ? this.openInBrowser(REPORT_PAGE) : 'There is no such form yet.'
  }

  /** Answers with a problem or null. */
  private openInBrowser(address: string): Promise<string | null> {
    return this.options.openPage(address).then(
      () => null,
      () => `${SYSTEM} could not open your browser.`,
    )
  }

  async 'folder:choose'() {
    const current = this.options.settings.get()
    const saveFolder = await this.options.pickFolder(current.saveFolder)
    return withFolderState(saveFolder ? this.options.settings.set({ saveFolder }) : current)
  }

  private async finish(
    jobId: string,
    job: Job,
    run: DownloadRun,
    log: JobLog,
    timer: ReturnType<typeof setInterval>,
  ): Promise<DownloadEvent> {
    let event: DownloadEvent
    try {
      const result = await run.result
      if (result.status === 'saved') {
        const { file, subtitles } = result
        this.saved.set(jobId, file)
        try {
          this.options.history.add(job.details, job.quality, file)
          void this.options.pictures.save(job.details.id)
        } catch (error) {
          // The video is saved, and that matters more than the list.
          log.write(`History: ${errorText(error)}`)
        }
        const folder = this.active?.workFolder
        if (folder) this.options.unfinished.forget(folder)
        event = { type: 'finished', jobId, file, bytes: (await savedBytes(file)) ?? 0, subtitles }
      } else if (result.status === 'stopped') {
        event = { type: 'cancelled', jobId }
        if (this.active?.keepPartialFiles === false) await this.discard(result.workFolder)
      } else {
        if (result.step === 'check') log.write(`Check: ${JSON.stringify(result.problem)}`)
        const kind = await failureKind(result)
        const isDamaged = kind === 'merge' || kind === 'check'
        const { workFolder } = result
        const canMergeAgain = isDamaged && (await hasBothStreams(workFolder))
        if (canMergeAgain) this.mergeable.set(jobId, { ...job, workFolder })
        // Trying again cannot help, so the unfinished files have no use.
        if (FAILURES[kind].next === 'another-link' || (isDamaged && !canMergeAgain)) {
          await this.discard(workFolder).catch(() => undefined)
        }
        const canResume = !isDamaged && FAILURES[kind].next !== 'another-link'
        event = {
          type: 'failed',
          jobId,
          failure: await this.failure(kind, log),
          canResume,
          canMergeAgain,
        }
      }
    } catch (error) {
      const output = errorText(error)
      log.write(output)
      const failure = await this.failure(classifyFailure(output), log)
      const canResume = this.options.unfinished.find(job.details.id, job.quality) !== undefined
      event = { type: 'failed', jobId, failure, canResume, canMergeAgain: false }
    }
    clearInterval(timer)
    await log.close()
    this.active = undefined
    this.updateAwake()
    this.options.send(event)
    // The queue has one notification for all its videos.
    if (this.queued?.jobId !== jobId) this.notify(downloadNotice(job.details.title, event))
    return event
  }

  /** The window gets a name for the log. Where it is stays here. */
  private async failure(kind: FailureKind, log: JobLog): Promise<Failure> {
    const name = basename(log.path)
    this.logs.set(name, log.path)
    if (kind !== 'extraction' && kind !== 'bot-check') return { kind, log: name }
    // A preview has repairs for changed sites. It does not help with the bot check.
    const engineUpdate = await this.options.updates.lookForFix(kind === 'extraction')
    return { kind, log: name, engineUpdate }
  }

  private openLog(name: string): JobLog {
    return new JobLog(join(this.options.logFolder, `${Date.now()}-${name}.log`))
  }
}

/** YouTube may have removed a language since it was chosen. Then it is reported as missing. */
const findTracks = (details: VideoDetails, { languages }: SubtitleChoice): SubtitleTrack[] =>
  languages.map(
    (id) =>
      details.subtitles.find((track) => track.id === id) ?? { id, name: id, isAutomatic: false },
  )

const hasBothStreams = (workFolder: string): Promise<boolean> =>
  findWorkFiles(workFolder, null).then(
    ({ streams }) => streams.length > 1,
    () => false,
  )

const signedIn = (programs: Programs, cookieFile: string): Programs => {
  const { leadingArgs = [], ...ytDlp } = programs.ytDlp
  return {
    ...programs,
    ytDlp: { ...ytDlp, leadingArgs: [...leadingArgs, '--cookies', cookieFile] },
  }
}

const withoutCookies = (infoJson: string): string =>
  JSON.stringify(
    JSON.parse(infoJson, (key, value: unknown) => (key === 'cookies' ? undefined : value)),
  )

const errorText = (error: unknown) => (error instanceof Error ? error.message : String(error))

const withFolderState = async (settings: Settings): Promise<SettingsReply> => ({
  ...settings,
  saveFolderFound: await saveFolderExists(settings.saveFolder),
})
