import { randomUUID } from 'node:crypto'
import { readFile, rm, stat } from 'node:fs/promises'
import { basename, join } from 'node:path'
import type {
  About,
  AppUpdateStatus,
  DetailsReply,
  DownloadEvent,
  LicenceName,
  RequestInput,
  RequestName,
  RequestOutput,
  SessionReply,
  Settings,
  SettingsReply,
  StartReply,
} from '@shared/api'
import { MAX_PASTED } from '@shared/api'
import { FAILURES, type Failure, type FailureKind } from '@shared/failures'
import { checkVideoLink } from '@shared/video-link'
import engines from '../../../engines.json'
import type { AppUpdates } from '../app-updates'
import type { SettingsStore } from '../database/settings'
import type { Programs } from '../engines/store'
import type { EngineUpdates } from '../engines/updates'
import type { SessionStore } from '../session/session-store'
import { JobLog } from '../process/job-log'
import { classifyFailure } from '../video/classify-failure'
import { downloadSettings, type DownloadSettings } from '../video/download-settings'
import { ProgressTracker } from '../video/progress'
import { downloadVideo, type DownloadResult, type DownloadRun } from '../video/download-video'
import { findWorkFiles } from '../video/fetch-streams'
import { bestAudio, estimateSpaceNeeded, listCompatible, listQualities } from '../video/qualities'
import {
  readDetails,
  type DetailsResult,
  type ReadDetailsRun,
  type VideoDetails,
} from '../video/read-details'
import { checkSaveFolder, folderExists, isTooFull, sizeOf } from '../video/save-folder'
import { isInside } from '../video/work-folder'

export interface BackendOptions {
  programs: () => Promise<Programs>
  settings: SettingsStore
  version: string
  appUpdates: AppUpdates
  licenceFiles: Record<LicenceName, string>
  updates: EngineUpdates
  session: SessionStore
  /** Shows the Windows file picker for a cookie file. Null when the user closes it. */
  pickSessionFile: () => Promise<string | null>
  /** Opens a file in its usual program. Answers with a problem, or ''. */
  openFile: (file: string) => Promise<string>
  showInFolder: (file: string) => void
  readClipboard: () => Promise<string>
  writeClipboard: (text: string) => Promise<void>
  /** Shows the Windows folder picker. Null when the user closes it. */
  pickFolder: (current: string) => Promise<string | null>
  logFolder: string
  /** Folders that are deleted together with Grabmux, so no video may go there. */
  ownFolders: readonly string[]
  /** Replaces the waiting times after a lost connection in tests. */
  retrySleep?: string
  send: (event: DownloadEvent) => void
}

const REPORT_EVERY_MS = 500
const REMOVE = { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }

const BUSY: StartReply = {
  ok: false,
  problem: 'busy',
  message: 'Another download is still running.',
}

/** What is needed to run a download, and to go on with it later. */
interface Job {
  /** The video and quality. A new attempt with the same target can use the old files. */
  target: string
  details: VideoDetails
  infoJson: string
  settings: DownloadSettings
  saveFolder: string
  workFolder?: string
  mergeOnly?: boolean
}

interface ActiveDownload {
  jobId: string
  run: DownloadRun
  done: Promise<void>
  keepPartialFiles: boolean
}

type Handlers = { [N in RequestName]: (input: RequestInput<N>) => Promise<RequestOutput<N>> }

/** Does the work behind every request from the window. */
export class Backend implements Handlers {
  private reading: ReadDetailsRun | undefined
  private latestRead = 0
  private known: { details: VideoDetails; infoJson: string } | undefined
  private active: ActiveDownload | undefined
  private readonly saved = new Map<string, string>()
  private readonly logs = new Map<string, string>()
  /** Folders with unfinished files, by what was being downloaded. */
  private readonly unfinished = new Map<string, string>()
  /** Failed jobs whose streams were kept, by job. */
  private readonly mergeable = new Map<string, Job>()
  private usedSession = false
  private starting = false
  private closing = false

  constructor(private readonly options: BackendOptions) {}

  async 'link:check'({ text }: { text: string }) {
    return checkVideoLink(text)
  }

  async 'video:details'({ text }: { text: string }): Promise<DetailsReply> {
    const link = checkVideoLink(text)
    const turn = ++this.latestRead
    void this.reading?.stop()
    if (!link.ok) return { status: 'rejected', message: link.message }

    const log = this.openLog(link.id)
    const result = await this.readLink(link.url, turn, log).finally(() => log.close())
    if (!result || turn !== this.latestRead) return { status: 'replaced' }

    if (result.status !== 'ok') {
      const kind =
        result.status === 'not-supported' ? result.reason : classifyFailure(result.output)
      const failure = await this.failure(kind, log)
      if (kind === 'bot-check') failure.signIn = this.usedSession ? 'not-accepted' : 'none'
      return turn === this.latestRead ? { status: 'failed', failure } : { status: 'replaced' }
    }
    const { details, infoJson } = result
    this.known = { details, infoJson }
    return {
      status: 'ok',
      video: {
        id: details.id,
        title: details.title,
        channel: details.channel,
        durationSeconds: details.durationSeconds,
        thumbnailUrl: details.thumbnailUrl,
        qualities: listQualities(details),
        compatible: listCompatible(details)[0] ?? null,
        audio: bestAudio(details),
      },
    }
  }

  /** Answers with nothing if a newer link arrived in the meantime. */
  private async readLink(
    url: string,
    turn: number,
    log: JobLog,
  ): Promise<DetailsResult | undefined> {
    try {
      const programs = await this.options.programs()
      if (turn !== this.latestRead) return undefined
      return await this.options.session.use(async (cookieFile) => {
        // Another link may have arrived while the sign-in was being read.
        if (turn !== this.latestRead) return undefined
        this.usedSession = cookieFile !== undefined
        this.reading = readDetails(cookieFile ? signedIn(programs, cookieFile) : programs, url, log)
        const result = await this.reading.result
        // The download itself comes from media servers that never see the sign-in.
        return cookieFile && result.status === 'ok'
          ? { ...result, infoJson: withoutCookies(result.infoJson) }
          : result
      })
    } catch (error) {
      const output = errorText(error)
      log.write(output)
      return { status: 'failed', output }
    }
  }

  async 'download:start'(input: RequestInput<'download:start'>): Promise<StartReply> {
    return this.oneAtATime(() => this.start(input))
  }

  async 'download:merge-again'({
    jobId,
  }: RequestInput<'download:merge-again'>): Promise<StartReply> {
    return this.oneAtATime(async () => {
      const job = this.mergeable.get(jobId)
      if (!job?.workFolder || !(await folderExists(job.workFolder))) {
        const message = 'The downloaded files are gone. Download the video again.'
        return { ok: false, problem: 'files-missing', message }
      }
      const check = await checkSaveFolder(
        job.saveFolder,
        await sizeOf(job.workFolder),
        this.options.ownFolders,
      )
      if (!check.ok) return check
      this.mergeable.delete(jobId)
      return this.launch({ ...job, mergeOnly: true }, [])
    })
  }

  async 'download:delete-files'({ jobId }: RequestInput<'download:delete-files'>): Promise<null> {
    const folder = this.mergeable.get(jobId)?.workFolder
    this.mergeable.delete(jobId)
    if (folder) await rm(folder, REMOVE)
    return null
  }

  private async oneAtATime(start: () => Promise<StartReply>): Promise<StartReply> {
    if (this.active || this.starting) return BUSY
    this.starting = true
    try {
      return await start()
    } finally {
      this.starting = false
    }
  }

  private async start(input: RequestInput<'download:start'>): Promise<StartReply> {
    if (this.known?.details.id !== input.videoId) {
      return { ok: false, problem: 'details-missing', message: 'Paste the link again.' }
    }
    const { details, infoJson } = this.known
    const settings = downloadSettings(
      input.quality,
      listQualities(details).map((quality) => quality.resolution),
    )
    const { saveFolder } = this.options.settings.get()
    const target = JSON.stringify([details.id, input.quality])
    const earlier = this.unfinished.get(target)
    const workFolder = earlier && (await folderExists(earlier)) ? earlier : undefined
    const needed = estimateSpaceNeeded(details, input.quality)
    const present = workFolder && isInside(workFolder, saveFolder) ? await sizeOf(workFolder) : 0
    const check = await checkSaveFolder(
      saveFolder,
      needed && Math.max(0, needed - present),
      this.options.ownFolders,
    )
    if (!check.ok) return check
    const warnings = [settings.message, check.warning].filter((text) => text !== undefined)
    return this.launch({ target, details, infoJson, settings, saveFolder, workFolder }, warnings)
  }

  private async launch(job: Job, warnings: string[]): Promise<StartReply> {
    const programs = await this.options.programs()
    if (this.closing) return BUSY

    const jobId = randomUUID()
    const log = this.openLog(jobId)
    const tracker = new ProgressTracker(job.details)
    const report = () => this.options.send({ type: 'progress', jobId, progress: tracker.current })
    const run = downloadVideo({
      ...job,
      programs,
      video: job.details,
      retrySleep: this.options.retrySleep,
      log,
      onLine: (line) => {
        if (tracker.read(line)) report()
      },
      onChecking: () => {
        tracker.checking()
        report()
      },
    })
    if (job.mergeOnly) tracker.merging()
    const timer = setInterval(report, REPORT_EVERY_MS)
    this.active = {
      jobId,
      run,
      done: this.finish(jobId, job, run, log, timer),
      keepPartialFiles: true,
    }
    return { ok: true, jobId, warnings }
  }

  async 'download:cancel'(input: RequestInput<'download:cancel'>): Promise<null> {
    if (this.active?.jobId === input.jobId) await this.stopDownload(input.keepPartialFiles)
    return null
  }

  get isDownloading(): boolean {
    return this.active !== undefined
  }

  /** Stops every outside program for good. Partial files stay, so they can be resumed. */
  async stopEverything(): Promise<void> {
    this.closing = true
    this.latestRead++
    await Promise.all([this.reading?.stop(), this.stopDownload(true)])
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
    const file = this.saved.get(jobId)
    const isThere = file && (await stat(file).then(Boolean, () => false))
    if (!isThere) return 'The file was moved, renamed or deleted.'
    if (action === 'show') {
      this.options.showInFolder(file)
      return null
    }
    const problem = await this.options.openFile(file)
    return problem ? 'Windows could not open this file. Try Show in folder.' : null
  }

  async 'log:show'({ log, action }: RequestInput<'log:show'>): Promise<string | null> {
    const file = this.logs.get(log)
    const text = file && (await readFile(file, 'utf8').catch(() => undefined))
    if (!file || text === undefined) return 'The log was moved or deleted.'
    if (action === 'copy') {
      await this.options.writeClipboard(text)
      return null
    }
    return (await this.options.openFile(file)) ? 'Windows could not open the log. Copy it.' : null
  }

  async 'clipboard:read'() {
    return (await this.options.readClipboard()).slice(0, MAX_PASTED)
  }

  async 'settings:get'() {
    return withFolderState(this.options.settings.get())
  }

  async 'settings:set'(input: RequestInput<'settings:set'>) {
    return withFolderState(this.options.settings.set(input))
  }

  async 'about:get'(): Promise<About> {
    // The page also works when a program is missing. Then it shows what came with the app.
    const programs = await this.options.programs().catch(() => undefined)
    return {
      version: this.options.version,
      programs: [
        { name: 'yt-dlp', title: 'yt-dlp', program: programs?.ytDlp },
        { name: 'deno', title: 'Deno', program: programs?.deno },
        { name: 'ffmpeg', title: 'FFmpeg', program: programs?.ffmpeg },
      ].map(({ name, title, program }) => {
        const engine = name as keyof typeof engines
        const { version, licence } = engines[engine]
        return { name: engine, title, version: program?.version ?? version, licence }
      }),
    }
  }

  async 'licence:open'({ name }: RequestInput<'licence:open'>): Promise<string | null> {
    const problem = await this.options.openFile(this.options.licenceFiles[name])
    return problem ? 'Windows could not open this text. Install Grabmux again to repair it.' : null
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
    if (this.active || this.starting) {
      const problem = 'A video is downloading. Install the new version when it has finished.'
      return { ...appUpdates.status(), problem }
    }
    if (appUpdates.status().isReady) {
      // Nothing can start any more, so the restart cannot stop a download.
      await this.stopEverything()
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
    timer: NodeJS.Timeout,
  ): Promise<void> {
    const { target } = job
    let event: DownloadEvent
    try {
      const result = await run.result
      this.unfinished.delete(target)
      if (result.status === 'saved') {
        const { file } = result
        this.saved.set(jobId, file)
        event = { type: 'finished', jobId, file, bytes: (await stat(file)).size }
      } else if (result.status === 'stopped') {
        event = { type: 'cancelled', jobId }
        if (this.active?.keepPartialFiles === false) await rm(result.workFolder, REMOVE)
        else this.unfinished.set(target, result.workFolder)
      } else {
        if (result.step === 'check') log.write(`Check: ${JSON.stringify(result.problem)}`)
        const kind = await failureKind(result)
        const isDamaged = kind === 'merge' || kind === 'check'
        const { workFolder } = result
        const canMergeAgain = isDamaged && (await hasBothStreams(workFolder))
        if (canMergeAgain) this.mergeable.set(jobId, { ...job, workFolder })
        // Trying again cannot help, so the unfinished files have no use.
        if (FAILURES[kind].next === 'another-link' || (isDamaged && !canMergeAgain)) {
          await rm(workFolder, REMOVE).catch(() => undefined)
        }
        const canResume = !isDamaged && FAILURES[kind].next !== 'another-link'
        if (canResume) this.unfinished.set(target, workFolder)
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
      const canResume = this.unfinished.has(target)
      event = { type: 'failed', jobId, failure, canResume, canMergeAgain: false }
    }
    clearInterval(timer)
    await log.close()
    this.active = undefined
    this.options.send(event)
  }

  /** The window gets a name for the log. Where it is stays here. */
  private async failure(kind: FailureKind, log: JobLog): Promise<Failure> {
    const name = basename(log.path)
    this.logs.set(name, log.path)
    if (kind !== 'extraction' && kind !== 'bot-check') return { kind, log: name }
    return { kind, log: name, engineUpdate: await this.options.updates.lookForFix() }
  }

  private openLog(name: string): JobLog {
    return new JobLog(join(this.options.logFolder, `${Date.now()}-${name}.log`))
  }
}

async function failureKind(
  result: Extract<DownloadResult, { status: 'failed' }>,
): Promise<FailureKind> {
  if (result.step === 'check') return 'check'
  const kind = classifyFailure(result.output)
  if (result.step === 'download' || kind === 'disk-full' || kind === 'engine') return kind
  if (!(await folderExists(result.workFolder))) return 'folder'
  // FFmpeg does not always say that the drive is full.
  return (await isTooFull(result.workFolder).catch(() => false)) ? 'disk-full' : 'merge'
}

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
  saveFolderFound: await folderExists(settings.saveFolder),
})
