import { countVideos } from '@shared/common/count-videos'
import { isAboutSite } from '@shared/facts/problems/failures'
import { siteOf } from '@shared/facts/sites/sites'
import type { Notice } from '@shared/backend/app/notices'
import type { FailedVideo } from '@shared/backend/database/failed'
import type { Surroundings } from '@shared/backend/engines/renewal'
import { compareVersions } from '@shared/backend/engines/version'
import type { BackendOptions } from '@shared/backend/options'
import type { FailedVideos } from '@shared/backend/saved/failed-videos'
import { earlierBotCheck } from '@shared/backend/sign-in/bot-checks'
import { isInQueue } from './queue-store'
import type { QueueRun } from './queue-parts'
import type { VideoQueue } from './video-queue'

/** With each version of yt-dlp. */
const MOST = 20
const DAYS_30 = 30 * 24 * 60 * 60 * 1000

type Options = Pick<BackendOptions, 'settings' | 'programs' | 'mayStartQueue' | 'queue' | 'failed'>
type Queue = Pick<
  VideoQueue,
  'queue' | 'details' | 'schedule' | 'state' | 'saveAgain' | 'isRunning' | 'isWaiting'
>

interface Try {
  video: FailedVideo
  /** Of yt-dlp. */
  version: string
  /** Its number in the queue. */
  id: number
  /** What was in the queue when this one began. */
  others: ReadonlySet<number>
}

/**
 * A site has changed, a video has failed, and a newer yt-dlp can read it now (GM-579). Then Grabmux tries it once more, one
 * after the other and only while the user wants nothing else of it. Each video is tried once with each version.
 */
export class AfterRepair {
  private current: Try | undefined
  private isLooking = false
  private isClosed = false
  /** The user wants it this time. */
  private isAsked = false
  /** The titles of those that were saved, for one notification at the end. */
  private saved: string[] = []

  constructor(
    private readonly options: Options,
    private readonly failed: Pick<FailedVideos, 'tryWith'>,
    private readonly queue: () => Queue,
    private readonly around: Pick<Surroundings, 'running' | 'mayDownload'>,
    private readonly tell: (notice: Notice) => void,
  ) {}

  get isRunning(): boolean {
    return this.current !== undefined
  }

  /** How many the user could try now. None while Grabmux does it by itself. */
  async count(): Promise<number> {
    if (this.isOn || this.isRunning) return 0
    return this.wanted(await this.version()).length
  }

  /** The answer of the user to that. After a no, only a newer version brings the question back. */
  async answer(isYes: boolean): Promise<void> {
    if (!isYes) return this.giveUp()
    this.isAsked = true
    await this.look()
  }

  /** Tries the next one if nothing is in the way. Never throws. */
  async look(): Promise<void> {
    if (this.isLooking || this.isRunning || this.isClosed) return
    this.isLooking = true
    try {
      await this.next()
    } catch {
      // The list of failed videos stays as it is.
    } finally {
      this.isLooking = false
    }
  }

  /** The queue has ended. Answers with what it did beside this, or with nothing if that was all. */
  ended(run: QueueRun): QueueRun | undefined {
    const { current } = this
    if (!current) return run
    this.current = undefined
    const { id, video, others } = current
    const queue = this.queue()
    queue.details.byItself.delete(video.videoId)
    const { items } = queue.state()
    const state = items.find((item) => item.id === id)?.state
    const saved = run.saved - Number(state === 'done')
    const failed = run.failed - Number(state === 'failed')
    const isAlone =
      saved + failed === 0 && items.every((item) => item.id === id || others.has(item.id))
    if (state === 'done') this.saved.push(video.title)
    // The user has stopped it or paused the queue, and that counts for the rest too.
    if (state === undefined || run.isPaused) void this.giveUp()
    else {
      if (run.stop && isAboutSite(run.stop.failure.kind)) this.leaveSite(current)
      if (state !== 'done') this.takeBack(current, isAlone)
      void this.look()
    }
    return isAlone && !run.isPaused ? undefined : { ...run, saved, failed }
  }

  close(): void {
    this.isClosed = true
  }

  private get isOn(): boolean {
    return this.isAsked || this.options.settings.get().renewsItself
  }

  private async next(): Promise<void> {
    if (!this.isOn) return this.end()
    if (!this.isCalm()) return
    const version = await this.version()
    if (this.wanted(version).length === 0) return this.end()
    // Asked last, because something may have begun meanwhile.
    if (!(await this.around.mayDownload()) || !this.isCalm()) return
    const [video] = this.wanted(version)
    if (video) this.begin(video, version)
  }

  /** The user has started nothing, and has nothing to decide. */
  private isCalm(): boolean {
    const queue = this.queue()
    if (this.isClosed || this.around.running() > 0 || queue.isRunning || queue.isWaiting)
      return false
    if (queue.state().stop) return false
    if (this.isAsked) return true
    const { mayStartQueue } = this.options
    return queue.schedule.state?.phase !== 'waiting' && (mayStartQueue?.() ?? true)
  }

  private async version(): Promise<string> {
    return (await this.options.programs()).ytDlp.version
  }

  /** How many may still be tried with this version. */
  private left(version: string): number {
    const { again } = this.options.settings.renewal
    return again.version === version ? again.left : MOST
  }

  private keepLeft(version: string, left: number): void {
    const { settings } = this.options
    settings.renewal = { ...settings.renewal, again: { version, left } }
  }

  /** The newest one first. Only a newer yt-dlp can repair what a change of the site has broken. */
  private wanted(version: string): FailedVideo[] {
    const since = Date.now() - DAYS_30
    const isWanted = ({ videoId, failure, failedAt, engine }: FailedVideo) =>
      failure === 'extraction' &&
      failedAt >= since &&
      (engine === null || compareVersions(version, engine) > 0) &&
      !earlierBotCheck(this.options, siteOf(videoId))
    return this.options.failed.list().filter(isWanted).slice(0, this.left(version))
  }

  private begin(video: FailedVideo, version: string): void {
    const queue = this.queue()
    const others = new Set(queue.state().items.map(({ id }) => id))
    this.keepLeft(version, this.left(version) - 1)
    this.failed.tryWith(version, video)
    // Only the user may use their sign-in.
    if (!this.isAsked) queue.details.byItself.add(video.videoId)
    const current = { video, version, id: 0, others }
    this.current = current
    queue.saveAgain(video)
    const item = queue.state().items.find((one) => one.videoId === video.videoId && isInQueue(one))
    if (item) current.id = item.id
    else this.current = undefined
  }

  /** It did not work, so the queue looks as before. */
  private takeBack({ id, video, others }: Try, isAlone: boolean): void {
    const { queue, details } = this.queue()
    if (others.has(id)) this.options.queue.setState(id, 'failed', video.failure)
    else {
      this.options.queue.remove([id])
      details.forget(id)
    }
    if (isAlone) queue.forgetStop()
    queue.report()
  }

  /** The site does not want to be asked now, so its other videos wait for the next version. */
  private leaveSite({ video, version }: Try): void {
    const { failed } = this.options
    const site = siteOf(video.videoId)
    for (const { videoId, failure } of failed.list())
      if (failure === 'extraction' && siteOf(videoId) === site) failed.noteEngine(videoId, version)
  }

  private async giveUp(): Promise<void> {
    this.keepLeft(await this.version(), 0)
    this.end()
  }

  private end(): void {
    this.isAsked = false
    const titles = this.saved.splice(0)
    if (titles.length > 0 && !this.isClosed) this.tell(savedAfterAll(titles))
  }
}

const savedAfterAll = (titles: readonly string[]): Notice => ({
  title:
    titles.length === 1
      ? `Saved after all: ${titles[0]}`
      : `${countVideos(titles.length)} saved after all`,
  body: 'A new version of the download engine made it possible.',
  page: 'queue',
  moment: 'A download or a recording was saved',
})
