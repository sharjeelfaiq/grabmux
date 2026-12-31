import type { DownloadEvent, QueueState, StartReply } from '@shared/api'
import type { Handlers } from './answer-request'
import { DETAILS_GONE } from '@shared/facts/problems/same-words'
import { ConnectionGuard } from '@shared/backend/internet/connection'
import { Downloads } from './downloads/downloads'
import type { Job } from './downloads/job'
import { deleteUnfinished, listUnfinished } from './downloads/unfinished-files'
import { Logs } from '@shared/backend/problems/logs'
import { FailedVideos } from '@shared/backend/saved/failed-videos'
import { installWhenIdle } from './app/app-updates'
import { downloadNotice, holdNotice, queueNotice } from './app/notices'
import type { BackendOptions } from './options'
import type { QueueRun } from './queue/queue-parts'
import { AfterRepair } from './queue/after-repair'
import { QueueRequests } from './queue/queue-requests'
import { VideoQueue } from './queue/video-queue'
import { FollowedLists } from '@shared/backend/lists/followed-lists'
import { Readings } from '@shared/backend/video/readings'
import { VideoLists } from '@shared/backend/lists/video-lists'
import { KeepTexts } from '@shared/backend/text/keep-texts'
import { VideoTexts } from '@shared/backend/text/video-texts'
import { SavedVideos } from '@shared/backend/saved/saved-videos'
import { StayAwake } from '@shared/backend/app/stay-awake'
import { RunningWork } from './app/running-work'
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
  readonly keeping: KeepTexts
  protected readonly lists: VideoLists
  protected readonly followed: FollowedLists
  protected readonly downloads: Downloads
  private readonly guard: ConnectionGuard
  private readonly awake: StayAwake
  readonly queue: VideoQueue
  readonly running: RunningWork
  private readonly saved: SavedVideos
  private readonly failed: FailedVideos
  protected readonly again: AfterRepair
  private readonly teller: Teller

  constructor(options: BackendOptions) {
    super(options)
    const { signal } = this.closing
    this.failed = new FailedVideos(options)
    this.teller = new Teller(options)
    this.logs = new Logs(options, (log) => this.failed.logFile(log))
    this.awake = new StayAwake(options.keepAwake)
    this.guard = new ConnectionGuard(options, () => void this.connectionChanged())
    const around = {
      running: () => this.logs.running,
      mayDownload: () => this.guard.mayDownload(),
    }
    options.renewal.watch({
      ...around,
      isTryingAgain: () => this.again.isRunning,
      looked: () => void this.again.look(),
    })
    this.readings = new Readings(options, this.logs, signal)
    this.keeping = new KeepTexts(options, () => this.texts, signal)
    this.texts = new VideoTexts(options, this.logs, this.readings, (videoId, text) =>
      this.keeping.loaded(videoId, text),
    )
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
      { ...options, keeping: this.keeping },
      this.logs,
      this.failed,
      signal,
      (videoId) => this.readings.again(videoId),
      () => this.updateAwake(),
      (video, event) => this.downloadEnded(video, event),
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
      () => !this.again.isRunning && this.teller.tell(holdNotice(this.guard)),
      this.teller.tell,
    )
    this.again = new AfterRepair(options, this.failed, () => this.queue, around, this.teller.tell)
    this.running = new RunningWork(this.downloads, this.queue)
    this.saved = new SavedVideos(options, this.failed, this.keeping, signal)
    options.pictures.prune()
  }

  'video:details': Answer<'video:details'> = (input) => this.readings.readForPage(input)

  'download:start': Answer<'download:start'> = async (input): Promise<StartReply> => {
    const known = this.readings.find(input.videoId)
    if (!known) {
      return { ok: false, problem: 'details-missing', message: DETAILS_GONE }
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
  'history:remove': Answer<'history:remove'> = ({ ids }) => this.saved.remove(ids)
  'history:delete-files': Answer<'history:delete-files'> = ({ ids }) => this.saved.deleteFiles(ids)
  'history:open-several': Answer<'history:open-several'> = (input) => this.saved.openSeveral(input)
  'history:clear': Answer<'history:clear'> = () => this.saved.remove()
  'remembered:get': Answer<'remembered:get'> = () => this.saved.remembered()
  'remembered:open': Answer<'remembered:open'> = (input) => this.saved.openRemembered(input)
  'remembered:clear': Answer<'remembered:clear'> = () => this.saved.forgetRemembered()
  'history:restore': Answer<'history:restore'> = () => this.saved.restore()
  'failed:get': Answer<'failed:get'> = () => this.failed.list()
  'failed:remove': Answer<'failed:remove'> = ({ ids }) => this.failed.remove(ids)
  'failed:retry': Answer<'failed:retry'> = async ({ id }) =>
    this.queue.saveAgain(this.failed.find(id))
  'removed:forget': Answer<'removed:forget'> = async ({ from }) => {
    if (from === 'history') {
      this.saved.forgetRemoved()
    } else this.queue.forgetRemoved()
    this.options.pictures.prune()
    return null
  }
  'picture:get': Answer<'picture:get'> = ({ videoId }) => this.saved.picture(videoId)

  'settings:set': Answer<'settings:set'> = async (input) => {
    const settings = await changeSettings(this.options, input)
    this.guard.applySetting()
    void this.options.renewal.look()
    return settings
  }
  'clipboard:take-link': Answer<'clipboard:take-link'> = () =>
    takeCopiedLink(this.options, this.readings.latestVideo)

  'app-update:install': Answer<'app-update:install'> = () =>
    installWhenIdle(this.options, this.isDownloading || this.downloads.isBusy, () =>
      this.stopEverything(),
    )

  'log:show': Answer<'log:show'> = (input) => this.logs.show(input)

  get isDownloading(): boolean {
    return this.downloads.current !== undefined || this.queue.isRunning
  }

  get isRecording(): boolean {
    return this.downloads.isRecording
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
    this.options.renewal.close()
    this.again.close()
    this.queue.close()
    this.followed.close()
    this.texts.stop()
    await Promise.all([
      this.readings.close(),
      this.lists.close(),
      this.keeping.close(),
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

  private queueEnded(ended: QueueRun): void {
    const run = this.again.ended(ended)
    if (run) this.teller.tell(this.followed.notice(run) ?? queueNotice(run), run.isQuiet)
  }

  private downloadEnded(video: { id: string; title: string }, event: DownloadEvent): void {
    // The queue has one notification for all its videos.
    if (event.jobId !== this.queue.jobId) this.teller.tell(downloadNotice(video, event))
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
