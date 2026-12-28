import type { AppUpdateStatus, DownloadEvent, QueueState, StartReply } from '@shared/api'
import type { Handlers } from './answer-request'
import { ConnectionGuard } from '@shared/backend/internet/connection'
import { Downloads } from './downloads/downloads'
import type { Job } from './downloads/job'
import { deleteUnfinished, listUnfinished } from './downloads/unfinished-files'
import { Logs } from '@shared/backend/problems/logs'
import { FailedVideos } from '@shared/backend/saved/failed-videos'
import { downloadNotice, holdNotice, queueNotice } from '@shared/backend/app/notices'
import type { BackendOptions } from './options'
import type { QueueRun } from './queue/queue-parts'
import { QueueRequests } from './queue/queue-requests'
import { VideoQueue } from './queue/video-queue'
import { FollowedLists } from '@shared/backend/lists/followed-lists'
import { Readings } from '@shared/backend/video/readings'
import { VideoLists } from '@shared/backend/lists/video-lists'
import { VideoTexts } from '@shared/backend/text/video-texts'
import { SavedVideos } from '@shared/backend/saved/saved-videos'
import { StayAwake } from '@shared/backend/app/stay-awake'
import { Teller } from '@shared/backend/app/teller'
import { changeSettings, takeCopiedLink } from '@shared/backend/settings/user-settings'

export type { BackendOptions } from './options'

type Answer<N extends keyof Handlers> = Handlers[N]

/**
 * Joins the parts that do the work, and answers every request with one of them. A new request needs
 * one line here. What it does belongs into a part.
 */
export class Backend extends QueueRequests implements Handlers {
  /** Aborted when Grabmux closes. Nothing starts after that. */
  private readonly closing = new AbortController()
  private readonly logs: Logs
  readonly readings: Readings
  readonly texts: VideoTexts
  protected readonly lists: VideoLists
  protected readonly followed: FollowedLists
  protected readonly downloads: Downloads
  private readonly guard: ConnectionGuard
  private readonly awake: StayAwake
  readonly queue: VideoQueue
  private readonly saved: SavedVideos
  private readonly failed: FailedVideos
  private readonly teller: Teller

  constructor(options: BackendOptions) {
    super(options)
    const { signal } = this.closing
    this.failed = new FailedVideos(options)
    this.teller = new Teller(options)
    this.logs = new Logs(options, (log) => this.failed.logFile(log))
    this.awake = new StayAwake(options.keepAwake)
    this.guard = new ConnectionGuard(options, () => void this.connectionChanged())
    this.readings = new Readings(options, this.logs, signal)
    this.texts = new VideoTexts(options, this.logs, this.readings)
    this.lists = new VideoLists(options, this.logs, this.readings, signal)
    this.followed = new FollowedLists(
      options,
      this.lists.kept,
      () => this.queue,
      this.guard,
      this.teller.tell,
      () => this.queueChanged(this.queue.state()),
    )
    this.downloads = new Downloads(
      options,
      this.logs,
      this.failed,
      signal,
      (videoId) => this.readings.again(videoId),
      () => this.updateAwake(),
      (title, event) => this.downloadEnded(title, event),
      (job, isQueued) => this.internetLost(job, isQueued),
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
      () => this.teller.tell(holdNotice(this.guard)),
      this.teller.tell,
    )
    this.saved = new SavedVideos(options, this.failed)
    options.pictures.prune()
  }

  'video:details': Answer<'video:details'> = (input) => this.readings.readForPage(input)

  'text:get': Answer<'text:get'> = (input) => this.texts.getForPage(input)
  'text:stop': Answer<'text:stop'> = async () => {
    this.texts.stop()
    return null
  }
  'text:copy': Answer<'text:copy'> = (input) => this.texts.copy(input)
  'text:save': Answer<'text:save'> = (input) => this.texts.save(input)

  'download:start': Answer<'download:start'> = async (input): Promise<StartReply> => {
    const known = this.readings.find(input.videoId)
    if (!known) {
      return { ok: false, problem: 'details-missing', message: 'Paste the link again.' }
    }
    if (!(await this.guard.mayDownload())) {
      return this.queue.additions.waitFor(this.guard.reason, known, input)
    }
    return (await this.downloads.start(known, input)).reply
  }
  'download:merge-again': Answer<'download:merge-again'> = async ({ jobId }) =>
    (await this.downloads.mergeAgain(jobId)).reply
  'download:lift-limit': Answer<'download:lift-limit'> = async ({ jobId }) => {
    this.downloads.liftLimit(jobId)
    return null
  }
  'download:finish': Answer<'download:finish'> = async ({ jobId }) => {
    await this.downloads.finishRecording(jobId)
    return null
  }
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
  'unfinished:save': Answer<'unfinished:save'> = async ({ id }) =>
    (await this.downloads.saveRecording(id)).reply
  'unfinished:delete': Answer<'unfinished:delete'> = async ({ id }) => {
    await deleteUnfinished(this.options.unfinished, id, this.downloads.current?.workFolder)
    return this['unfinished:get']()
  }

  'history:get': Answer<'history:get'> = () => this.saved.list()
  'history:open': Answer<'history:open'> = (input) => this.saved.openFromList(input)
  'history:remove': Answer<'history:remove'> = ({ id }) => this.saved.remove(id)
  'history:delete-files': Answer<'history:delete-files'> = ({ id }) => this.saved.deleteFiles(id)
  'history:clear': Answer<'history:clear'> = () => this.saved.remove()
  'remembered:get': Answer<'remembered:get'> = () => this.saved.remembered()
  'remembered:open': Answer<'remembered:open'> = (input) => this.saved.openRemembered(input)
  'remembered:clear': Answer<'remembered:clear'> = () => this.saved.forgetRemembered()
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

  'settings:set': Answer<'settings:set'> = async (input) => {
    const settings = await changeSettings(this.options, input)
    this.guard.applySetting()
    return settings
  }
  'clipboard:take-link': Answer<'clipboard:take-link'> = () =>
    takeCopiedLink(this.options, this.readings.latestVideo)

  'app-update:install': Answer<'app-update:install'> = async (): Promise<AppUpdateStatus> => {
    const { appUpdates } = this.options
    if (this.isDownloading || this.downloads.isBusy) {
      const problem = 'A video is downloading. Install the new version when it has finished.'
      return { ...appUpdates.status(), problem }
    }
    if (this.options.sending.isMoving) {
      const problem = 'A video is being sent. Install the new version when it has arrived.'
      return { ...appUpdates.status(), problem }
    }
    if (appUpdates.status().isReady) {
      // Nothing can start any more, so the restart cannot stop a download.
      if (!this.options.systemEndsApp) await this.stopEverything()
      await appUpdates.install()
    }
    return appUpdates.status()
  }

  'log:show': Answer<'log:show'> = (input) => this.logs.show(input)

  get isDownloading(): boolean {
    return this.downloads.current !== undefined || this.queue.isRunning
  }

  get isRecording(): boolean {
    return this.downloads.isRecording
  }

  /** Of what is being saved. */
  get currentTitle(): string | undefined {
    return this.downloads.current?.title ?? this.queue.runningTitle
  }

  /** Stops the running download, and the queue goes on. Partial files stay. */
  async cancelCurrent(): Promise<void> {
    const { current } = this.downloads
    // A download that was started without the queue goes first.
    const isQueued = this.queue.isRunning && (!current || current.jobId === this.queue.jobId)
    if (isQueued) await this.queue.cancelRunning()
    else await this.downloads.stopForLater()
  }

  /**
   * On a phone, the system can end work behind other apps after some hours. Then everything waits
   * until the user is back.
   */
  setTimeOver(isOver: boolean): void {
    this.guard.setTimeOver(isOver)
  }

  /** The user is back, or the device has slept. So the internet may be back too. */
  lookForInternet(): void {
    this.guard.lookNow()
  }

  /** When Grabmux looks again for a stream that has not started yet. */
  get nextLook(): number | undefined {
    return this.queue.planned.nextLook
  }

  /** When Grabmux looks for new videos in the lists of the user. */
  get nextCheck(): number | undefined {
    return this.followed.nextLook
  }

  /** Android has called Grabmux because it is time. Answers whether there is work. */
  startPlanned(): boolean {
    this.queue.look()
    this.followed.look(true)
    return this.isDownloading || this.queue.planned.needsDevice || this.followed.isLooking
  }

  /** Stops every outside program for good. Partial files stay for later. */
  async stopEverything(): Promise<void> {
    this.closing.abort()
    this.guard.close()
    this.queue.close()
    this.followed.close()
    this.texts.stop()
    await Promise.all([
      this.readings.close(),
      this.lists.close(),
      this.lists.kept.stop(),
      this.queue.stopReading(),
      this.downloads.stopForLater(),
      this.options.sending.close(),
    ])
    this.updateAwake()
    await this.options.sessions.cleanUp().catch(() => undefined)
  }

  /** Downloads stop or go on when the user wants them to cost no data. */
  private async connectionChanged(): Promise<void> {
    if (this.closing.signal.aborted) return
    if (this.guard.hasToWait) {
      await this.queue.hold(this.guard.isTimeOver)
      const { current } = this.downloads
      const job = current && current.jobId !== this.queue.jobId && (await this.downloads.pause())
      if (job) this.queue.additions.wait({ ...job, readAt: Date.now() }, job)
    }
    this.queue.goOn()
  }

  /** Answers whether this one waits for the internet. The queue takes one that was started without it. */
  private internetLost(job: Job, isQueued: boolean): boolean {
    if (!this.guard.lose(job.details.id)) return false
    if (!isQueued) this.queue.additions.wait({ ...job, readAt: Date.now() }, job)
    return true
  }

  private queueChanged(state: QueueState): void {
    this.updateAwake()
    this.options.sendQueue({ ...state, follow: this.followed.state })
  }

  private queueEnded(run: QueueRun): void {
    this.teller.tell(this.followed.notice(run) ?? queueNotice(run), run.isQuiet)
  }

  private downloadEnded(title: string, event: DownloadEvent): void {
    // The queue has one notification for all its videos.
    if (event.jobId !== this.queue.jobId) this.teller.tell(downloadNotice(title, event))
  }

  /** After each start and end. */
  private updateAwake(): void {
    const isOpen = !this.closing.signal.aborted
    if (isOpen) this.queue.cutOff.note()
    this.awake.update({
      isWorking:
        isOpen && (this.isDownloading || this.queue.needsDevice || this.followed.isLooking),
      isWaiting: isOpen && this.queue.isWaiting,
      isLost: this.guard.isLost,
    })
  }
}
