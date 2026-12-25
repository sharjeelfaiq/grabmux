import type {
  QueueAddLinksReply,
  QueueAddReply,
  QueueSaveReply,
  QueueState,
  RequestInput,
} from '@shared/api'
import { withContainer, type QualityChoice } from '@shared/quality'
import { checkVideoLink } from '@shared/video-link'
import type { Downloads } from '../downloads/downloads'
import type { BackendOptions } from '../options'
import type { Reading, Readings } from '../reading/readings'
import { usableQuality } from '../video/qualities'
import type { VideoDetails } from '../video/read-details'
import { DownloadQueue, type QueueRun } from './download-queue'
import { isInQueue, type SavedQueueItem } from './queue-store'
import { QueuedDetails } from './queued-details'
import { QueuedDownload } from './queued-download'

type QueueOptions = Pick<BackendOptions, 'queue' | 'settings' | 'pictures'>

/** Answers every request about the queue. DownloadQueue decides what runs when. */
export class VideoQueue {
  private readonly queue: DownloadQueue
  private readonly details = new QueuedDetails()
  private readonly download: QueuedDownload

  constructor(
    private readonly options: QueueOptions,
    private readonly readings: Readings,
    private readonly downloads: Downloads,
    closing: AbortSignal,
    onChange: (state: QueueState) => void,
    onEnd: (run: QueueRun) => void,
  ) {
    this.download = new QueuedDownload(
      readings,
      downloads,
      this.details,
      (item, details) => this.describe(item, details),
      closing,
    )
    this.queue = new DownloadQueue(
      options.queue,
      (item, onJob) => this.download.run(item, onJob),
      onChange,
      onEnd,
    )
  }

  get isRunning(): boolean {
    return this.queue.isRunning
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

  /** Adds videos that were not read yet. */
  addLinks({ links }: RequestInput<'queue:add-links'>): QueueAddLinksReply {
    const present = new Set(
      this.queue
        .state()
        .items.filter(isInQueue)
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
    if (videos.length > 0) this.queue.addAll(videos, this.usualQuality())
    const added = videos.length
    return { queue: this.queue.state(), added, repeated: wanted.size - added }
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

  start(): QueueState {
    this.queue.start()
    return this.queue.state()
  }

  move({ id, to }: RequestInput<'queue:move'>): QueueState {
    this.queue.move(id, to)
    return this.queue.state()
  }

  remove({ id }: RequestInput<'queue:remove'>): QueueState {
    if (this.queue.remove(id)) {
      this.details.forget(id)
      this.options.pictures.prune()
    }
    return this.queue.state()
  }

  retry({ id }: RequestInput<'queue:retry'>): QueueState {
    this.queue.retry(id)
    return this.queue.state()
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
  private describe({ id, quality }: SavedQueueItem, details: VideoDetails): QualityChoice {
    const usable = usableQuality(quality, details, this.options.settings.get().defaultContainer)
    void this.options.pictures.save(details.id)
    this.queue.describe(id, details.title, usable)
    return usable
  }
}
