import { randomUUID } from 'node:crypto'
import { setTimeout as sleep } from 'node:timers/promises'
import type { DownloadEvent, RequestInput } from '@shared/api'
import { FAILURES, isAboutDevice } from '@shared/facts/problems/failures'
import { engineLine } from '@shared/backend/engines/version'
import { errorText } from '@shared/backend/common/error-text'
import type { FailedVideos } from '@shared/backend/saved/failed-videos'
import type { Logs } from '@shared/backend/problems/logs'
import type { BackendOptions } from '@shared/backend/options'
import type { KnownVideo } from '@shared/backend/video/readings'
import type { DownloadRun } from './download-video'
import { afterLoss, endOfJob, type EndedJobs, type RunningJob } from './end-of-job'
import { busy, refused, type DownloadChoice, type Job, type Launched } from './job'
import { listPlaced, notePlaced } from './placed'
import { coverOf, prepareJob, prepareMerge } from './prepare-job'
import { noteRecording, readRecording } from '@shared/backend/live/recordings'
import { runJob, titleOf } from './run-job'
import { discard } from './unfinished-files'

type DownloadOptions = Pick<
  BackendOptions,
  | 'programs'
  | 'settings'
  | 'history'
  | 'queue'
  | 'pictures'
  | 'fetchCover'
  | 'sponsorBlock'
  | 'unfinished'
  | 'ownFolders'
  | 'retrySleep'
  | 'send'
>

interface ActiveDownload extends RunningJob {
  run: DownloadRun
  liftLimit: () => void
  /** Ends with the event that was sent to the window. */
  done: Promise<DownloadEvent>
}

/** Measured in docs/speed.md. */
const PIECES = 4

const NOT_IN_QUEUE = {
  ok: false,
  problem: 'cannot-record',
  message: 'This is a live stream. Open its link on its own to record it.',
} as const

/** Runs one download at a time, with or without the queue. */
export class Downloads {
  private active: ActiveDownload | undefined
  private starting = false
  /** A stream takes the place of what is running. */
  private isTaken = false
  /** The folders of downloads whose speed limit the user took away. */
  private readonly withoutLimit = new Set<string>()
  /** The videos whose site did not like several pieces at once. */
  private readonly inSinglePieces = new Set<string>()
  private readonly ended: EndedJobs = { savedFiles: new Map(), mergeable: new Map() }

  constructor(
    private readonly options: DownloadOptions,
    private readonly logs: Logs,
    private readonly failed: FailedVideos,
    private readonly closing: AbortSignal,
    /** Asks the site for new addresses of a video. */
    private readonly readAgain: (videoId: string) => Promise<string | undefined>,
    /** Called after each start and each end. */
    private readonly onChange: () => void,
    /** Called after the window has heard about the end. */
    private readonly onEnd: (title: string, event: DownloadEvent) => void,
    /** The internet was lost. Answers whether this one waits until it is back. */
    private readonly mayWait: (job: Job, isQueued: boolean) => boolean,
  ) {
    listPlaced(options)
  }

  get current(): { jobId: string; title: string; workFolder?: string } | undefined {
    if (!this.active) return undefined
    const { jobId, job, workFolder } = this.active
    return { jobId, title: titleOf(job), workFolder }
  }

  /** What is being saved without the queue. */
  get runningAlone(): Pick<RunningJob, 'jobId' | 'job'> | undefined {
    return this.active?.isQueued ? undefined : this.active
  }

  /** Also while a download is getting ready. */
  get isBusy(): boolean {
    return this.active !== undefined || this.starting
  }

  /** A stream is being recorded, which can be ended without losing it. */
  get isRecording(): boolean {
    return this.active?.job.details.isLive === true
  }

  savedFile(jobId: string): string | undefined {
    return this.ended.savedFiles.get(jobId)
  }

  start(video: KnownVideo, choice: DownloadChoice, isQueued = false): Promise<Launched> {
    if (isQueued && video.details.isLive) return Promise.resolve(refused(NOT_IN_QUEUE))
    if (isQueued && this.isTaken) return Promise.resolve(busy())
    return this.oneAtATime(async () => {
      const prepared = await prepareJob(this.options, video, choice)
      if (!prepared.ok) return refused(prepared.reply)
      const launched = await this.launch(prepared.job, prepared.warnings, isQueued)
      void launched.done?.then((event) => {
        // The next try reads the video again then.
        if (event.type === 'failed' && !isAboutDevice(event.failure.kind)) video.isDoubtful = true
      })
      return launched
    })
  }

  /** For the queue. A download that was started without it goes first. */
  async startInTurn(
    video: KnownVideo,
    choice: DownloadChoice,
    signal: AbortSignal,
  ): Promise<Launched | undefined> {
    const cancelled = new Promise<void>((done) => signal.addEventListener('abort', () => done()))
    for (;;) {
      await Promise.race([this.active?.done, cancelled])
      if (signal.aborted) return undefined
      const launched = await this.start(video, choice, true)
      const { reply } = launched
      if (reply.ok || reply.problem !== 'busy' || this.closing.aborted) return launched
      await sleep(100)
    }
  }

  /** For a stream, which does not wait. What is running goes on after it. */
  async startFirst(
    video: KnownVideo,
    choice: DownloadChoice,
    makeRoom: () => Promise<void>,
  ): Promise<Launched> {
    this.isTaken = true
    try {
      for (;;) {
        await makeRoom()
        await this.active?.done
        const launched = await this.start(video, choice)
        const { reply } = launched
        if (reply.ok || reply.problem !== 'busy' || this.closing.aborted) return launched
        await sleep(100)
      }
    } finally {
      this.isTaken = false
    }
  }

  mergeAgain(jobId: string): Promise<Launched> {
    return this.oneAtATime(async () => {
      const prepared = await prepareMerge(this.options, this.ended.mergeable.get(jobId))
      if (!prepared.ok) return refused(prepared.reply)
      this.ended.mergeable.delete(jobId)
      return this.launch(prepared.job, prepared.warnings)
    })
  }

  /** Saves a recording that was left behind when Grabmux ended. */
  saveRecording(id: number): Promise<Launched> {
    return this.oneAtATime(async () => {
      const item = this.options.unfinished.list().find((item) => item.id === id)
      const job = item && (await readRecording(item.folder))
      const cover = job && coverOf(this.options, job)
      const prepared = await prepareMerge(this.options, job && { ...job, cover })
      if (!prepared.ok) return refused(prepared.reply)
      return this.launch(prepared.job, prepared.warnings)
    })
  }

  /** Deletes the streams that were kept for merging again. */
  async deleteFiles(jobId: string): Promise<void> {
    const folder = this.ended.mergeable.get(jobId)?.workFolder
    this.ended.mergeable.delete(jobId)
    if (folder) await discard(this.options.unfinished, folder)
  }

  async cancel({ jobId, keepPartialFiles }: RequestInput<'download:cancel'>): Promise<void> {
    if (this.active?.jobId === jobId) await this.stop(keepPartialFiles)
  }

  /** Stops the running download until later. Answers with it, unless it has ended in another way. */
  async pause(): Promise<Job | undefined> {
    // Joining the streams needs no connection.
    if (!this.active || this.active.job.mergeOnly) return undefined
    // Later the stream would be another one.
    if (this.active.job.details.isLive) {
      await this.finishRecording()
      return undefined
    }
    const { job, done } = this.active
    this.active.waits = true
    await this.stop(true)
    return (await done).type === 'cancelled' ? job : undefined
  }

  /** Ends the recording of a stream, and saves what there is. */
  async finishRecording(jobId = this.active?.jobId): Promise<void> {
    if (!this.active || this.active.jobId !== jobId) return
    // Without anything recorded, there is nothing to keep.
    this.active.keepPartialFiles = false
    const { run, done } = this.active
    await run.finish()
    await done
  }

  /** The running download goes on from its files without a limit, also after a pause. */
  liftLimit(jobId: string): void {
    if (this.active?.jobId !== jobId) return
    this.withoutLimit.add(this.active.workFolder ?? '')
    this.active.liftLimit()
  }

  /** The same for a recording, and what was downloaded of any other video stays for later. */
  async stopForLater(): Promise<void> {
    if (this.active?.job.details.isLive) await this.finishRecording()
    else await this.stop(true)
  }

  async stop(keepPartialFiles: boolean): Promise<void> {
    if (!this.active) return
    this.active.keepPartialFiles = keepPartialFiles
    const { run, done } = this.active
    await run.stop()
    await done
  }

  private async oneAtATime(start: () => Promise<Launched>): Promise<Launched> {
    if (this.isBusy) return busy()
    this.starting = true
    try {
      return await start()
    } finally {
      this.starting = false
    }
  }

  private async launch(job: Job, warnings: string[], isQueued = false): Promise<Launched> {
    const programs = await this.options.programs()
    if (this.closing.aborted) return busy()

    const jobId = randomUUID()
    const log = this.logs.open(jobId)
    log.write(engineLine(programs.ytDlp.version))
    const { workFolder } = job
    const running: RunningJob = {
      jobId,
      job,
      log,
      workFolder,
      keepPartialFiles: true,
      isQueued,
    }
    const lifting = new AbortController()
    const { id } = job.details
    const { speedLimit: megabytes, severalPieces } = this.options.settings.get()
    const hasLimit = megabytes !== null && !this.withoutLimit.has(job.workFolder ?? '')
    const { run, stopReports } = runJob(job, {
      programs,
      options: this.options,
      log,
      speedLimit: hasLimit ? { megabytes, lifted: lifting.signal } : undefined,
      pieces: severalPieces && !this.inSinglePieces.has(id) ? PIECES : 1,
      onRefused: () => this.inSinglePieces.add(id),
      readAgain: () => this.readAgain(id),
      onProgress: (progress) => this.options.send({ type: 'progress', jobId, progress }),
      onPlaced: (file) => notePlaced(this.options, job, running.workFolder ?? '', file),
      onWorkFolder: (folder) => {
        running.workFolder = folder
        const { quality, subtitles } = job
        const { title } = job.details
        this.options.unfinished.save({ videoId: id, title, quality, subtitles, folder })
        if (job.details.isLive && !job.mergeOnly) {
          noteRecording(folder, job).catch((error: unknown) => log.write(errorText(error)))
        }
      },
    })
    const done = this.finish(running, run, stopReports)
    this.active = Object.assign(running, { run, done, liftLimit: () => lifting.abort() })
    this.onChange()
    return { reply: { ok: true, jobId, warnings }, done }
  }

  private async finish(
    running: RunningJob,
    run: DownloadRun,
    stopReports: () => void,
  ): Promise<DownloadEvent> {
    const ended = await endOfJob(this.options, running, run.result, this.ended, this.logs)
    const event = this.closing.aborted ? ended : afterLoss(ended, running, this.mayWait)
    stopReports()
    await running.log.close()
    this.noteEnd(running, event)
    this.active = undefined
    this.onChange()
    this.options.send(event)
    this.onEnd(titleOf(running.job), event)
    return event
  }

  /** Keeps the list of failed downloads true, before the window asks for it. */
  private noteEnd({ job, isQueued }: RunningJob, event: DownloadEvent): void {
    if (event.type === 'finished') this.failed.saved(job.details.id)
    // A stream can only be recorded while it runs, so there is nothing to try again later.
    if (event.type !== 'failed' || isQueued || job.details.isLive) return
    // Such a download is only paused, and is listed with the unfinished ones.
    const isPaused = FAILURES[event.failure.kind].next === 'continue'
    if (!isPaused) this.failed.add(job.details, job, event.failure)
  }
}
