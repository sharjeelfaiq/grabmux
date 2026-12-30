import type { Downloads } from '@shared/backend/downloads/downloads'
import type { VideoQueue } from '@shared/backend/queue/video-queue'

/** What is being saved, and what can be done with it from outside the window. */
export class RunningWork {
  constructor(
    private readonly downloads: Downloads,
    private readonly queue: VideoQueue,
  ) {}

  get video(): { id: string; title: string } | undefined {
    const { current } = this.downloads
    if (current) return current
    const item = this.queue.state().items.find(({ state }) => state === 'running')
    return item && { id: item.videoId, title: item.title }
  }

  /** A download that was started without the queue goes first. */
  private get isQueued(): boolean {
    const { current } = this.downloads
    return this.queue.isRunning && (!current || current.jobId === this.queue.jobId)
  }

  /** Only the queue can go on later where it was. A recording would miss what comes meanwhile. */
  get canPause(): boolean {
    return this.isQueued && !this.downloads.isRecording
  }

  /**
   * The user has just started it, also with one press on a link that the queue then saves at once. The queue,
   * followed lists and planned streams begin without anybody.
   */
  get isAskedFor(): boolean {
    if (!this.downloads.current || this.queue.planned.recording) return false
    if (!this.isQueued) return true
    const running = this.queue.state().items.find(({ state }) => state === 'running')
    return running !== undefined && running.id === this.queue.additions.asked
  }

  pause(): void {
    if (this.canPause) this.queue.pause()
  }

  /** The queue goes on with the next one. Partial files stay. */
  async cancel(): Promise<void> {
    if (this.isQueued) await this.queue.cancelRunning()
    else await this.downloads.stopForLater()
  }
}
