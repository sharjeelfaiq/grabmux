import { randomUUID } from 'node:crypto'
import { rm, stat } from 'node:fs/promises'
import { join } from 'node:path'
import type {
  DetailsReply,
  DownloadEvent,
  RequestInput,
  RequestName,
  RequestOutput,
  Settings,
  SettingsReply,
  StartReply,
} from '@shared/api'
import { MAX_PASTED } from '@shared/api'
import { checkVideoLink } from '@shared/video-link'
import type { SettingsStore } from '../database/settings'
import type { Programs } from '../engines/store'
import type { EngineUpdates } from '../engines/updates'
import { JobLog } from '../process/job-log'
import { downloadSettings } from '../video/download-settings'
import { ProgressTracker } from '../video/progress'
import { downloadVideo, type DownloadRun } from '../video/download-video'
import { bestAudio, estimateSpaceNeeded, listCompatible, listQualities } from '../video/qualities'
import { readDetails, type ReadDetailsRun, type VideoDetails } from '../video/read-details'
import { checkSaveFolder, folderExists } from '../video/save-folder'

export interface BackendOptions {
  programs: () => Promise<Programs>
  settings: SettingsStore
  updates: EngineUpdates
  /** Opens a file in its usual program. Answers with a problem, or ''. */
  openFile: (file: string) => Promise<string>
  showInFolder: (file: string) => void
  readClipboard: () => Promise<string>
  /** Shows the Windows folder picker. Null when the user closes it. */
  pickFolder: (current: string) => Promise<string | null>
  logFolder: string
  send: (event: DownloadEvent) => void
}

const REPORT_EVERY_MS = 500

const BUSY: StartReply = {
  ok: false,
  problem: 'busy',
  message: 'Another download is still running.',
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

    const programs = await this.options.programs()
    if (turn !== this.latestRead) return { status: 'replaced' }
    const log = this.openLog(link.id)
    const reading = readDetails(programs, link.url, log)
    this.reading = reading
    const result = await reading.result.finally(() => log.close())
    if (turn !== this.latestRead) return { status: 'replaced' }

    if (result.status !== 'ok') return result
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

  async 'download:start'(input: RequestInput<'download:start'>): Promise<StartReply> {
    if (this.active || this.starting) return BUSY
    this.starting = true
    try {
      return await this.start(input)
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
    const check = await checkSaveFolder(saveFolder, estimateSpaceNeeded(details, input.quality))
    if (!check.ok) return check
    const programs = await this.options.programs()
    if (this.closing) return BUSY

    const jobId = randomUUID()
    const log = this.openLog(jobId)
    const tracker = new ProgressTracker(details)
    const report = () => this.options.send({ type: 'progress', jobId, progress: tracker.current })
    const run = downloadVideo({
      programs,
      infoJson,
      video: details,
      settings,
      saveFolder,
      log,
      onLine: (line) => {
        if (tracker.read(line)) report()
      },
      onChecking: () => {
        tracker.checking()
        report()
      },
    })
    const timer = setInterval(report, REPORT_EVERY_MS)
    this.active = { jobId, run, done: this.finish(jobId, run, log, timer), keepPartialFiles: true }
    const warnings = [settings.message, check.warning].filter((text) => text !== undefined)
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

  async 'clipboard:read'() {
    return (await this.options.readClipboard()).slice(0, MAX_PASTED)
  }

  async 'settings:get'() {
    return withFolderState(this.options.settings.get())
  }

  async 'settings:set'(input: RequestInput<'settings:set'>) {
    return withFolderState(this.options.settings.set(input))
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

  async 'folder:choose'() {
    const current = this.options.settings.get()
    const saveFolder = await this.options.pickFolder(current.saveFolder)
    return withFolderState(saveFolder ? this.options.settings.set({ saveFolder }) : current)
  }

  private async finish(
    jobId: string,
    run: DownloadRun,
    log: JobLog,
    timer: NodeJS.Timeout,
  ): Promise<void> {
    let event: DownloadEvent
    try {
      const result = await run.result
      if (result.status === 'saved') {
        const { file } = result
        this.saved.set(jobId, file)
        event = { type: 'finished', jobId, file, bytes: (await stat(file)).size }
      } else if (result.status === 'stopped') {
        event = { type: 'cancelled', jobId }
        if (this.active?.keepPartialFiles === false) {
          const options = { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }
          await rm(result.workFolder, options)
        }
      } else {
        const output = result.step === 'check' ? JSON.stringify(result.problem) : result.output
        event = { type: 'failed', jobId, step: result.step, output }
      }
    } catch (error) {
      const output = error instanceof Error ? error.message : String(error)
      event = { type: 'failed', jobId, step: 'download', output }
    }
    clearInterval(timer)
    await log.close()
    this.active = undefined
    this.options.send(event)
  }

  private openLog(name: string): JobLog {
    return new JobLog(join(this.options.logFolder, `${Date.now()}-${name}.log`))
  }
}

const withFolderState = async (settings: Settings): Promise<SettingsReply> => ({
  ...settings,
  saveFolderFound: await folderExists(settings.saveFolder),
})
