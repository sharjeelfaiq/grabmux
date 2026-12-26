import type { QueueChangeReply, QueueState, RequestInput, Video } from '@shared/api'
import { withPart, type QualityChoice } from '@shared/quality'
import { isClip } from '@shared/sites'
import { linkTo } from '@shared/video-link'
import { earlierBotCheck } from '../bot-checks'
import type { ConnectionGuard } from '../connection'
import type { Downloads } from '../downloads/downloads'
import type { FailedVideo } from '../database/failed'
import type { FailedVideos } from '../failed-videos'
import type { BackendOptions } from '../options'
import { PlannedDownloads } from '../planned/look-for-planned'
import { videoForPage } from '../reading/video-for-page'
import type { Reading, Readings } from '../reading/readings'
import type { Tell } from '../teller'
import { canFetchParts, detailsOfPart } from '../video/cut-part'
import { estimateDownload, usableQuality } from '../video/qualities'
import type { VideoDetails } from '../video/parse-details'
import { changedChoice, idsToChange } from './change-queued'
import { DownloadQueue } from './download-queue'
import { QueueAdditions } from './queue-additions'
import { QueueGroups } from './queue-groups'
import type { QueueRun } from './queue-parts'
import type { SavedQueueItem } from './queue-store'
import { QueuedDetails } from './queued-details'
import { QueuedDownload } from './queued-download'
import { Reminders } from './reminders'
import { Schedule } from './schedule'

type QueueOptions = Pick<
  BackendOptions,
  | 'queue'
  | 'settings'
  | 'pictures'
  | 'kept'
  | 'queuePauseMs'
  | 'mayStartQueue'
  | 'isWoken'
  | 'remindsWhenClosed'
>

/** Between two videos of one site. */
const PAUSE_MS = 2000

/** Answers every request about the queue. DownloadQueue decides what runs when. */
export class VideoQueue {
  private readonly queue: DownloadQueue
  private readonly details = new QueuedDetails()
  private readonly download: QueuedDownload
  private readonly groups: QueueGroups
  /** Everything that puts videos into the queue. */
  readonly additions: QueueAdditions
  readonly schedule: Schedule
  readonly planned: PlannedDownloads
  private readonly reminders: Reminders

  constructor(
    private readonly options: QueueOptions,
    private readonly readings: Readings,
    downloads: Downloads,
    private readonly guard: ConnectionGuard,
    private readonly failed: FailedVideos,
    closing: AbortSignal,
    onChange: (state: QueueState) => void,
    onEnd: (run: QueueRun) => void,
    /** The downloads begin to wait for the connection. */
    onHold: () => void,
    /** Tells what became of a planned stream. */
    notify: Tell,
  ) {
    this.download = new QueuedDownload(
      readings,
      downloads,
      this.details,
      (item, details) => this.describe(item, details),
      closing,
    )
    this.queue = new DownloadQueue(options.queue, {
      run: (item, onJob) => this.download.run(item, options.queue.groups.placeOf(item), onJob),
      pauseMs: options.queuePauseMs ?? PAUSE_MS,
      earlierBlock: (site) => earlierBotCheck(options, site),
      onChange,
      onFailed: ({ videoId: id, title, quality, subtitles }, failure) =>
        failed.add({ id, title }, { quality, subtitles }, failure),
      onEnd: (run) => {
        this.schedule.queueEnded()
        onEnd({ ...run, isQuiet: this.details.endRun() })
      },
      plans: () => ({
        schedule: this.schedule.state ?? undefined,
        planned: this.planned.items,
        recording: this.planned.recording,
        reminders: this.reminders.list(),
      }),
      mayDownload: () => guard.mayDownload(),
      describeHold: (id) => this.describeHold(id),
      onHold: (item, isNew) => {
        void this.readHeld(item)
        if (isNew) onHold()
      },
    })
    this.schedule = new Schedule({
      settings: options.settings,
      start: () => this.queue.start(),
      pause: () => {
        this.queue.end()
        void this.hold(true)
      },
      isRunning: () => this.queue.isRunning || this.queue.isWaiting,
      onChange: () => this.queue.report(),
      mayStart: options.mayStartQueue,
      isWoken: options.isWoken,
    })
    this.groups = new QueueGroups(options.queue, this.queue, async (id, andRemove) => {
      if (andRemove) await this.download.cancel({ id, keepPartialFiles: true })
      else if (this.download.id === id) await this.download.hold()
    })
    this.additions = new QueueAdditions(
      options,
      this.queue,
      readings,
      this.details,
      () => downloads.current !== undefined,
      (id, reading) => void this.describeWhenRead(id, reading),
    )
    this.planned = new PlannedDownloads(options, readings, downloads, guard, {
      additions: this.additions,
      hold: () => this.download.hold(),
      onChange: () => this.queue.report(),
      notify,
    })
    this.reminders = new Reminders({
      ...options,
      items: () => options.queue.list(),
      onChange: () => this.queue.report(),
      notify,
    })
  }

  get isRunning(): boolean {
    return this.queue.isRunning
  }

  /** The device has to stay awake for what is planned. */
  get needsDevice(): boolean {
    return this.schedule.needsDevice || this.planned.needsDevice
  }

  /** Started downloads wait for a connection that costs no data. */
  get isWaiting(): boolean {
    return this.queue.isWaiting
  }

  get runningTitle(): string | undefined {
    return this.queue.state().items.find(({ state }) => state === 'running')?.title
  }

  /** The job of the download that runs, or was the last. */
  get jobId(): string | undefined {
    return this.download.jobId
  }

  state(): QueueState {
    return this.queue.state()
  }

  /** Stops the queued download that is running, if it may not use this connection. */
  async hold(alsoAllowed = false): Promise<void> {
    const { id } = this.download
    if (alsoAllowed) this.queue.forgetAllowed()
    if (this.isRunning && id !== undefined && !this.queue.mayUseData(id)) await this.download.hold()
  }

  /** Looks again whether one that waits for the connection may run now. */
  goOn(): void {
    this.queue.goOn()
  }

  allowData({ id }: RequestInput<'queue:allow-data'>): QueueState {
    this.queue.allowData(id)
    return this.queue.state()
  }

  /** Null takes the time back. */
  plan(times: RequestInput<'queue:schedule'>): QueueState {
    if (!times) this.schedule.clear()
    else if (!this.schedule.set(times)) throw new Error('This time is over')
    return this.queue.state()
  }

  /** The user wants to hear about the videos of a site that wait after a bot check. */
  remind(input: RequestInput<'queue:remind'>): QueueState {
    this.reminders.set(input)
    return this.queue.state()
  }

  /** The system has called Grabmux, because it is time for something. */
  look(): void {
    this.schedule.look(true)
    this.planned.look()
    this.reminders.look()
  }

  start(): QueueState {
    this.schedule.startedByHand()
    this.queue.start()
    return this.queue.state()
  }

  move({ id, to }: RequestInput<'queue:move'>): QueueState {
    this.queue.move({ id }, to)
    return this.queue.state()
  }

  remove({ id }: RequestInput<'queue:remove'>): QueueState {
    this.queue.remove([id]).forEach((id) => this.details.forget(id))
    return this.queue.state()
  }

  /** Does something with a whole list of videos. */
  async changeGroup(input: RequestInput<'queue:group'>): Promise<QueueState> {
    await this.groups.change(input)
    return this.queue.state()
  }

  restore(): QueueState {
    this.queue.restore()
    return this.queue.state()
  }

  forgetRemoved(): void {
    this.queue.forgetRemoved()
  }

  /** What is known about a video in the queue, for changing it. */
  video(id: number): Video | null {
    const known = this.details.find(id)
    return known ? videoForPage(known.details, false) : null
  }

  /** Changes one of them, those of one list, or all that wait. */
  change(input: RequestInput<'queue:change'>): QueueChangeReply {
    const { quality } = input
    const container = this.options.settings.get().defaultContainer
    const changed = this.queue.change(idsToChange(input, this.queue.state().items), (item) => {
      const known = this.details.find(item.id)
      const usable = known ? usableQuality(quality, known.details, container) : quality
      return changedChoice(input, item, usable)
    })
    return { queue: this.queue.state(), isChanged: changed > 0 }
  }

  retry({ id }: RequestInput<'queue:retry'>): QueueState {
    this.queue.retry(id)
    return this.queue.state()
  }

  /** Tries a failed download from the history once more. False if it is not known any more. */
  saveAgain(wanted: FailedVideo | undefined): boolean {
    if (!wanted) return false
    this.queue.saveAgain({ id: wanted.videoId, title: wanted.title }, wanted)
    void this.options.pictures.save(wanted.videoId)
    return true
  }

  async cancel(input: RequestInput<'queue:cancel'>): Promise<QueueState> {
    await this.download.cancel(input)
    return this.queue.state()
  }

  /** Stops the queued download that is running. Partial files stay. */
  async cancelRunning(): Promise<void> {
    const { id } = this.download
    if (id !== undefined) await this.download.cancel({ id, keepPartialFiles: true })
  }

  /** Nothing starts any more. */
  close(): void {
    this.schedule.close()
    this.planned.close()
    this.reminders.close()
    this.queue.close()
  }

  async stopReading(): Promise<void> {
    await Promise.all([this.details.close(), this.download.stopReading()])
  }

  private describeHold(id: number): QueueState['hold'] {
    const { guard } = this
    const item = this.options.queue.list().find((item) => item.id === id)
    const known = this.details.find(id)
    const part = known && canFetchParts(known.details) ? item?.quality.part : undefined
    const bytes =
      item && known ? estimateDownload(detailsOfPart(known.details, part), item.quality) : null
    return { message: guard.reason, id, bytes, canAllow: !guard.isMissing }
  }

  /** The user sees the size before allowing it. Reading the details costs little data. */
  private async readHeld({ id, videoId }: SavedQueueItem): Promise<void> {
    if (this.guard.isMissing || this.details.has(id) || this.details.isBeingRead(id)) return
    if (this.readings.warning(videoId)) return
    const reading = this.readings.start({ id: videoId, url: linkTo(videoId) })
    this.details.keepReading(id, reading)
    await this.describeWhenRead(id, reading)
    // Its turn may come much later, and then it is read again.
    if (this.details.isReading(id, reading)) this.details.takeReading(id)
  }

  /** The title and the picture appear also while another video is being saved. */
  private async describeWhenRead(id: number, reading: Reading): Promise<void> {
    const read = await reading.read
    // It may have been taken out, or its turn may have come.
    if (!this.details.isReading(id, reading) || read?.result.status !== 'ok') return
    this.details.takeReading(id)
    const { details, infoJson } = read.result
    const { usedSession } = read
    const item = this.queue.state().items.find((item) => item.id === id)
    if (!item) return
    this.details.keep(id, { details, infoJson, usedSession, readAt: Date.now() })
    this.describe(item, details)
  }

  /** Answers with the quality that this video has. */
  private describe(
    item: Pick<SavedQueueItem, 'id' | 'quality' | 'videoId'>,
    details: VideoDetails,
  ): QualityChoice {
    const { id, quality, videoId } = item
    // It was known only by a short link until now.
    if (videoId !== details.id) this.failed.solve(videoId)
    const part = quality.part ?? (isClip(videoId) ? details.clip : undefined)
    const container = this.options.settings.get().defaultContainer
    const usable = usableQuality(withPart(quality, part), details, container)
    this.queue.describe(id, details, usable)
    void this.options.pictures.save(details.id)
    return usable
  }
}
