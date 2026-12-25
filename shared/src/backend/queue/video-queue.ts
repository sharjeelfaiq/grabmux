import type {
  QueueAddLinksReply,
  QueueAddReply,
  QueueChangeReply,
  QueueSaveReply,
  QueueState,
  RequestInput,
  Video,
} from '@shared/api'
import { isDeepStrictEqual } from 'node:util'
import { withContainer, type QualityChoice } from '@shared/quality'
import { checkVideoLink, linkTo } from '@shared/video-link'
import type { ConnectionGuard } from '../connection'
import type { Downloads } from '../downloads/downloads'
import type { FailedVideo } from '../database/failed'
import type { FailedVideos } from '../failed-videos'
import type { BackendOptions } from '../options'
import { videoForPage } from '../reading/video-for-page'
import type { KnownVideo, Reading, Readings } from '../reading/readings'
import type { DownloadChoice } from '../downloads/job'
import { estimateDownload, usableQuality } from '../video/qualities'
import type { VideoDetails } from '../video/parse-details'
import { DownloadQueue } from './download-queue'
import { newVideos, videosOfLinks } from './new-videos'
import type { QueueRun } from './queue-parts'
import { isInQueue, type SavedQueueItem } from './queue-store'
import { QueuedDetails } from './queued-details'
import { QueuedDownload } from './queued-download'

type QueueOptions = Pick<BackendOptions, 'queue' | 'settings' | 'pictures' | 'queuePauseMs'>

/** Between two videos of one site. */
const PAUSE_MS = 2000

/** Answers every request about the queue. DownloadQueue decides what runs when. */
export class VideoQueue {
  private readonly queue: DownloadQueue
  private readonly details = new QueuedDetails()
  private readonly download: QueuedDownload

  constructor(
    private readonly options: QueueOptions,
    private readonly readings: Readings,
    private readonly downloads: Downloads,
    private readonly guard: ConnectionGuard,
    private readonly failed: FailedVideos,
    closing: AbortSignal,
    onChange: (state: QueueState) => void,
    onEnd: (run: QueueRun) => void,
    /** Called when the downloads begin to wait for the connection. */
    onHold: () => void,
  ) {
    this.download = new QueuedDownload(
      readings,
      downloads,
      this.details,
      (item, details) => this.describe(item, details),
      closing,
    )
    this.queue = new DownloadQueue(options.queue, {
      run: (item, onJob) => this.download.run(item, onJob),
      pauseMs: options.queuePauseMs ?? PAUSE_MS,
      onChange,
      onFailed: ({ videoId: id, title, ...choice }, failure) =>
        failed.add({ id, title }, choice, failure),
      onEnd,
      mayDownload: () => guard.mayDownload(),
      describeHold: (id) => this.describeHold(id),
      onHold: (item, isNew) => {
        void this.readHeld(item)
        if (isNew) onHold()
      },
    })
  }

  get isRunning(): boolean {
    return this.queue.isRunning
  }

  /** Started downloads wait for a connection that costs no data. */
  get isWaiting(): boolean {
    return this.queue.isWaiting
  }

  get runningTitle(): string | undefined {
    return this.queue.state().items.find(({ state }) => state === 'running')?.title
  }

  /** The job of the queued download that is running, or was the last. */
  get jobId(): string | undefined {
    return this.download.jobId
  }

  state(): QueueState {
    return this.queue.state()
  }

  /** Adds a video whose details were read. */
  add({ videoId, quality, subtitles }: RequestInput<'queue:add'>): QueueAddReply {
    const known = this.readings.find(videoId)
    if (!known) return { ok: false, message: 'Paste the link again.' }
    this.details.keep(this.queue.add(known.details, quality, subtitles), known)
    void this.options.pictures.save(videoId)
    return { ok: true, queue: this.queue.state() }
  }

  /** Adds several videos of one post. Each one gets the next best quality if it lacks this one. */
  addPost({ videoIds, quality, start }: RequestInput<'queue:add-post'>): QueueAddReply {
    const videos = videoIds.flatMap((videoId) => this.readings.find(videoId) ?? [])
    if (videos.length < videoIds.length) return { ok: false, message: 'Paste the link again.' }
    const container = this.options.settings.get().defaultContainer
    const ids = videos.map((video) => {
      const id = this.queue.add(video.details, usableQuality(quality, video.details, container))
      this.details.keep(id, video)
      void this.options.pictures.save(video.details.id)
      return id
    })
    if (start) for (const id of ids) this.queue.startOnly(id)
    return { ok: true, queue: this.queue.state() }
  }

  /** Adds videos that were not read yet. */
  addLinks({ links }: RequestInput<'queue:add-links'>): QueueAddLinksReply {
    return this.addList({ videos: videosOfLinks(links) })
  }

  addList(input: RequestInput<'queue:add-list'>): QueueAddLinksReply {
    const { videos, repeated } = newVideos(input.videos, this.queue.state().items)
    if (videos.length > 0) this.queue.addAll(videos, this.usualQuality())
    return { queue: this.queue.state(), added: videos.length, repeated }
  }

  /** Saves one video that may still be being read. */
  saveLink({ link }: RequestInput<'queue:save-link'>): QueueSaveReply {
    const checked = checkVideoLink(link)
    if (!checked.ok) throw new Error(checked.message)
    const { id: videoId, url } = checked
    const present = this.queue
      .state()
      .items.find((item) => item.videoId === videoId && isInQueue(item))
    if (present && (present.state === 'running' || present.isStarted)) {
      return { queue: this.queue.state(), outcome: 'present' }
    }

    const isBusy = this.downloads.current !== undefined || this.isRunning
    const known = this.readings.find(videoId)
    const id =
      present?.id ??
      // The link stands in for the title until the video is read.
      this.queue.add({ id: videoId, title: known?.details.title ?? url }, this.usualQuality())
    const reading = this.readings.forPage(videoId)
    if (reading && !this.details.has(id)) {
      this.details.keepReading(id, reading)
      void this.describeWhenRead(id, reading)
    }
    this.queue.startOnly(id)
    return { queue: this.queue.state(), outcome: isBusy ? 'waiting' : 'started' }
  }

  /** Keeps a video whose details are known until the connection costs no data. */
  wait(video: KnownVideo, { quality, subtitles }: DownloadChoice): void {
    const present = this.queue
      .state()
      .items.find(
        (item) =>
          item.state === 'waiting' &&
          item.videoId === video.details.id &&
          isDeepStrictEqual(item.quality, quality),
      )
    const id = present?.id ?? this.queue.add(video.details, quality, subtitles)
    this.details.keep(id, video)
    void this.options.pictures.save(video.details.id)
    this.queue.startOnly(id)
  }

  /** Stops the queued download that is running, if it may not use this connection. */
  async hold(): Promise<void> {
    const { id } = this.download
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

  start(): QueueState {
    this.queue.start()
    return this.queue.state()
  }

  move({ id, to }: RequestInput<'queue:move'>): QueueState {
    this.queue.move(id, to)
    return this.queue.state()
  }

  remove({ id }: RequestInput<'queue:remove'>): QueueState {
    if (this.queue.remove(id)) this.details.forget(id)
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

  /** Changes one of them, or all that wait. */
  change({ id, quality, subtitles }: RequestInput<'queue:change'>): QueueChangeReply {
    const waiting = this.queue.state().items.filter(({ state }) => state === 'waiting')
    const ids = id === null ? waiting.map((item) => item.id) : [id]
    const container = this.options.settings.get().defaultContainer
    const changed = this.queue.change(ids, (item) => {
      const known = this.details.find(item.id)
      return {
        quality: known ? usableQuality(quality, known.details, container) : quality,
        subtitles: id === null ? item.subtitles : subtitles,
      }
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
    this.queue.close()
  }

  async stopReading(): Promise<void> {
    await Promise.all([this.details.close(), this.download.stopReading()])
  }

  private usualQuality(): QualityChoice {
    const { defaultQuality, defaultContainer } = this.options.settings.get()
    return withContainer(defaultQuality, defaultContainer)
  }

  private describeHold(id: number): QueueState['hold'] {
    const { guard } = this
    const item = this.options.queue.list().find((item) => item.id === id)
    const known = this.details.find(id)
    const bytes = item && known ? estimateDownload(known.details, item.quality) : null
    return { message: guard.reason, id, bytes, canAllow: !guard.isMissing }
  }

  /** The user sees the size before allowing it. Reading the details costs little data. */
  private async readHeld({ id, videoId }: SavedQueueItem): Promise<void> {
    if (this.guard.isMissing || this.details.has(id) || this.details.isBeingRead(id)) return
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
    const item = this.queue.state().items.find((item) => item.id === id)
    if (!item) return
    this.details.keep(id, { details, infoJson, readAt: Date.now() })
    this.describe(item, details)
  }

  /** Answers with the quality that this video has. */
  private describe(item: SavedQueueItem, details: VideoDetails): QualityChoice {
    const { id, quality, videoId } = item
    // It was known only by a short link until now.
    if (videoId !== details.id) this.failed.solve(videoId)
    const usable = usableQuality(quality, details, this.options.settings.get().defaultContainer)
    this.queue.describe(id, details, usable)
    void this.options.pictures.save(details.id)
    return usable
  }
}
