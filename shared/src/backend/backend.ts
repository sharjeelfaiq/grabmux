import type { AppUpdateStatus, DownloadEvent, QueueState, StartReply } from '@shared/api'
import { MAX_CLIPBOARD } from '@shared/api'
import { checkVideoLink } from '@shared/video-link'
import { describeApp, openLicence } from './about'
import type { Handlers } from './answer-request'
import { ConnectionGuard } from './connection'
import { Downloads } from './downloads/downloads'
import { deleteUnfinished, listUnfinished } from './downloads/unfinished-files'
import { Logs } from './logs'
import { FailedVideos } from './failed-videos'
import { downloadNotice, holdNotice, queueNotice, type Notice } from './notices'
import { openPage } from './open-page'
import type { BackendOptions } from './options'
import type { QueueRun } from './queue/queue-parts'
import { VideoQueue } from './queue/video-queue'
import { Readings } from './reading/readings'
import { SavedVideos } from './saved-videos'
import { addSession, deleteSession, sessionState } from './session/session-requests'
import { StayAwake } from './stay-awake'
import {
  changeSettings,
  chooseSaveFolder,
  copyLink,
  takeCopiedLink,
  withFolderState,
} from './user-settings'

export type { BackendOptions } from './options'

type Answer<N extends keyof Handlers> = Handlers[N]

/**
 * Joins the parts that do the work, and answers every request with one of them. A new request needs
 * one line here. What it does belongs into a part.
 */
export class Backend implements Handlers {
  /** Aborted when Grabmux closes. Nothing starts after that. */
  private readonly closing = new AbortController()
  private readonly logs: Logs
  private readonly readings: Readings
  private readonly downloads: Downloads
  private readonly guard: ConnectionGuard
  private readonly awake: StayAwake
  private readonly queue: VideoQueue
  private readonly saved: SavedVideos
  private readonly failed: FailedVideos

  constructor(private readonly options: BackendOptions) {
    const { signal } = this.closing
    this.failed = new FailedVideos(options)
    this.logs = new Logs(options, (log) => this.failed.logFile(log))
    this.awake = new StayAwake(options.keepAwake)
    this.guard = new ConnectionGuard(options, () => void this.connectionChanged())
    this.readings = new Readings(options, this.logs, signal)
    this.downloads = new Downloads(
      options,
      this.logs,
      this.failed,
      signal,
      () => this.updateAwake(),
      (title, event) => this.downloadEnded(title, event),
    )
    this.queue = new VideoQueue(
      options,
      this.readings,
      this.downloads,
      this.guard,
      this.failed,
      signal,
      (state) => this.queueChanged(state),
      (run) => this.queueEnded(run),
      () => this.notify(holdNotice()),
    )
    this.saved = new SavedVideos(options, this.failed)
    options.pictures.prune()
  }

  'link:check': Answer<'link:check'> = async ({ text }) => checkVideoLink(text)
  'link:take': Answer<'link:take'> = async () => this.options.takeLink()
  'link:copy': Answer<'link:copy'> = ({ videoId }) => copyLink(this.options, videoId)
  'video:details': Answer<'video:details'> = (input) => this.readings.readForPage(input)

  'download:start': Answer<'download:start'> = async (input): Promise<StartReply> => {
    const known = this.readings.find(input.videoId)
    if (!known) {
      return { ok: false, problem: 'details-missing', message: 'Paste the link again.' }
    }
    if (!(await this.guard.mayDownload())) {
      this.queue.wait(known, input)
      return { ok: false, problem: 'waits', message: this.guard.reason }
    }
    return (await this.downloads.start(known, input)).reply
  }
  'download:merge-again': Answer<'download:merge-again'> = async ({ jobId }) =>
    (await this.downloads.mergeAgain(jobId)).reply
  'download:delete-files': Answer<'download:delete-files'> = async ({ jobId }) => {
    await this.downloads.deleteFiles(jobId)
    return null
  }
  'download:cancel': Answer<'download:cancel'> = async (input) => {
    await this.downloads.cancel(input)
    return null
  }
  'download:open': Answer<'download:open'> = ({ jobId, action }) =>
    this.saved.open(this.downloads.savedFile(jobId), action)

  'unfinished:get': Answer<'unfinished:get'> = () =>
    listUnfinished(this.options.unfinished, this.queue.state(), this.downloads.current?.workFolder)
  'unfinished:delete': Answer<'unfinished:delete'> = async ({ id }) => {
    await deleteUnfinished(this.options.unfinished, id, this.downloads.current?.workFolder)
    return this['unfinished:get']()
  }

  'queue:get': Answer<'queue:get'> = async () => this.queue.state()
  'queue:add': Answer<'queue:add'> = async (input) => this.queue.add(input)
  'queue:add-links': Answer<'queue:add-links'> = async (input) => this.queue.addLinks(input)
  'queue:add-post': Answer<'queue:add-post'> = async (input) => this.queue.addPost(input)
  'queue:save-link': Answer<'queue:save-link'> = async (input) => this.queue.saveLink(input)
  'queue:start': Answer<'queue:start'> = async () => this.queue.start()
  'queue:allow-data': Answer<'queue:allow-data'> = async (input) => this.queue.allowData(input)
  'queue:move': Answer<'queue:move'> = async (input) => this.queue.move(input)
  'queue:video': Answer<'queue:video'> = async ({ id }) => this.queue.video(id)
  'queue:change': Answer<'queue:change'> = async (input) => this.queue.change(input)
  'queue:restore': Answer<'queue:restore'> = async () => this.queue.restore()
  'queue:remove': Answer<'queue:remove'> = async (input) => this.queue.remove(input)
  'queue:retry': Answer<'queue:retry'> = async (input) => this.queue.retry(input)
  'queue:cancel': Answer<'queue:cancel'> = (input) => this.queue.cancel(input)

  'history:get': Answer<'history:get'> = () => this.saved.list()
  'history:open': Answer<'history:open'> = (input) => this.saved.openFromList(input)
  'history:remove': Answer<'history:remove'> = ({ id }) => this.saved.remove(id)
  'history:clear': Answer<'history:clear'> = () => this.saved.remove()
  'history:restore': Answer<'history:restore'> = () => this.saved.restore()
  'failed:get': Answer<'failed:get'> = () => this.failed.list()
  'failed:remove': Answer<'failed:remove'> = ({ id }) => this.failed.remove(id)
  'failed:retry': Answer<'failed:retry'> = async ({ id }) =>
    this.queue.saveAgain(this.failed.find(id))
  'removed:forget': Answer<'removed:forget'> = async ({ from }) => {
    if (from === 'history') this.saved.forgetRemoved()
    else this.queue.forgetRemoved()
    this.options.pictures.prune()
    return null
  }
  'picture:get': Answer<'picture:get'> = ({ videoId }) => this.saved.picture(videoId)

  'settings:get': Answer<'settings:get'> = async () => withFolderState(this.options.settings.get())
  'settings:set': Answer<'settings:set'> = async (input) => {
    const settings = await changeSettings(this.options, input)
    this.guard.applySetting()
    return settings
  }
  'folder:choose': Answer<'folder:choose'> = () => chooseSaveFolder(this.options)
  'clipboard:read': Answer<'clipboard:read'> = async () =>
    (await this.options.readClipboard()).slice(0, MAX_CLIPBOARD)
  'clipboard:take-link': Answer<'clipboard:take-link'> = () =>
    takeCopiedLink(this.options, this.readings.latestVideo)

  'app-update:get': Answer<'app-update:get'> = async () => this.options.appUpdates.status()
  'app-update:check': Answer<'app-update:check'> = () => this.options.appUpdates.check()
  'app-update:download': Answer<'app-update:download'> = () => this.options.appUpdates.download()
  'app-update:install': Answer<'app-update:install'> = async (): Promise<AppUpdateStatus> => {
    const { appUpdates } = this.options
    if (this.isDownloading || this.downloads.isBusy) {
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

  'engines:get': Answer<'engines:get'> = () => this.options.updates.status()
  'engines:check': Answer<'engines:check'> = () => this.options.updates.check()
  'engines:install': Answer<'engines:install'> = () => this.options.updates.install()
  'engines:use-previous': Answer<'engines:use-previous'> = ({ name }) =>
    this.options.updates.usePrevious(name)
  'engines:use-channel': Answer<'engines:use-channel'> = ({ channel }) =>
    this.options.updates.useChannel(channel)

  'session:get': Answer<'session:get'> = () => sessionState(this.options.session)
  'session:add': Answer<'session:add'> = () => addSession(this.options)
  'session:delete': Answer<'session:delete'> = () => deleteSession(this.options.session)
  'session:open-extension': Answer<'session:open-extension'> = ({ browser }) =>
    openPage(this.options, browser)

  'about:get': Answer<'about:get'> = () => describeApp(this.options)
  'licence:open': Answer<'licence:open'> = ({ name }) => openLicence(this.options, name)
  'log:show': Answer<'log:show'> = (input) => this.logs.show(input)
  'feedback:open': Answer<'feedback:open'> = () => openPage(this.options, 'feedback')
  'website:open': Answer<'website:open'> = ({ page }) => openPage(this.options, page)
  'report:open': Answer<'report:open'> = () => openPage(this.options, 'report')
  'outage:get': Answer<'outage:get'> = () => this.options.outage.get()
  'outage:close': Answer<'outage:close'> = async ({ id }) => {
    this.options.outage.close(id)
    return null
  }

  get isDownloading(): boolean {
    return this.downloads.current !== undefined || this.queue.isRunning
  }

  /** Of the video that is being saved now. */
  get currentTitle(): string | undefined {
    return this.downloads.current?.title ?? this.queue.runningTitle
  }

  /** Stops the running download, and the queue goes on. Partial files stay. */
  async cancelCurrent(): Promise<void> {
    const { current } = this.downloads
    // A download that was started without the queue goes first.
    const isQueued = this.queue.isRunning && (!current || current.jobId === this.queue.jobId)
    if (isQueued) await this.queue.cancelRunning()
    else await this.downloads.stop(true)
  }

  /** Stops every outside program for good. Partial files stay, so they can be resumed. */
  async stopEverything(): Promise<void> {
    this.closing.abort()
    this.guard.close()
    this.queue.close()
    await Promise.all([this.readings.close(), this.queue.stopReading(), this.downloads.stop(true)])
    this.updateAwake()
    await this.options.session.cleanUp().catch(() => undefined)
  }

  /** Downloads stop or go on when the user wants them to cost no data. */
  private async connectionChanged(): Promise<void> {
    if (this.closing.signal.aborted) return
    if (this.guard.hasToWait) {
      await this.queue.hold()
      const { current } = this.downloads
      const job = current && current.jobId !== this.queue.jobId && (await this.downloads.pause())
      if (job) this.queue.wait({ ...job, readAt: Date.now() }, job)
    }
    this.queue.goOn()
  }

  private queueChanged(state: QueueState): void {
    this.updateAwake()
    this.options.sendQueue(state)
  }

  private queueEnded(run: QueueRun): void {
    this.notify(queueNotice(run))
  }

  private downloadEnded(title: string, event: DownloadEvent): void {
    // The queue has one notification for all its videos.
    if (event.jobId !== this.queue.jobId) this.notify(downloadNotice(title, event))
  }

  private notify(notice: Notice | undefined): void {
    if (notice && this.options.settings.get().notifications) this.options.notify(notice)
  }

  /** After everything that can start or end a download. */
  private updateAwake(): void {
    const isOpen = !this.closing.signal.aborted
    this.awake.update({
      isWorking: isOpen && this.isDownloading,
      isWaiting: isOpen && this.queue.isWaiting,
    })
  }
}
