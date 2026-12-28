import { cutOffSchema, type CutOff } from '@shared/messages/cut-off'
import type { Downloads } from '@shared/backend/downloads/downloads'
import type { BackendOptions } from '@shared/backend/options'
import type { DownloadQueue } from './download-queue'

const NOTE_EVERY_MS = 60_000

type Options = Pick<BackendOptions, 'settings' | 'queue' | 'unfinished' | 'howEnded'>

/**
 * Work that ended without Grabmux ending it: the system stopped the app, it crashed, or the device lost
 * its power. While something is being saved, a note says what. One that is still there at the next
 * start was cut off. Nothing goes on before the user wants it.
 */
export class CutOffWork {
  private earlier: CutOff | null
  private noted = ''
  /** Only while something is being saved. */
  private timer: ReturnType<typeof setInterval> | undefined

  constructor(
    private readonly options: Options,
    private readonly queue: DownloadQueue,
    private readonly downloads: Downloads,
    private readonly onChange: () => void,
  ) {
    const { settings, howEnded } = options
    const left = settings.work
    if (left) {
      settings.cutOff = left
      settings.work = null
    }
    this.earlier = settings.cutOff
    if (left && howEnded) void this.askWhy(left, howEnded).catch(() => undefined)
  }

  /** What the page says about it, as long as there is something to go on with. */
  get shown(): Pick<CutOff, 'at' | 'by'> | undefined {
    if (!this.earlier) return undefined
    const { at, by } = this.earlier
    return this.waiting(this.earlier).length > 0 || this.single(this.earlier)
      ? { at, by }
      : undefined
  }

  /** After everything that can start or end a download, and once a minute for the time. */
  note(isTime = false): void {
    try {
      this.write(isTime)
    } catch {
      // The drive may be full. The work itself goes on.
    }
  }

  private write(isTime: boolean): void {
    const { settings } = this.options
    const items = this.queue
      .state()
      .items.filter(({ state, isStarted }) => state === 'running' || isStarted)
      .map(({ id }) => id)
    const job = this.downloads.runningAlone?.job
    if (items.length === 0 && !job) {
      return this.takeBack()
    }
    const single = job && { videoId: job.details.id, isLive: job.details.isLive === true }
    const work = { items, single: single ?? null }
    const text = JSON.stringify(work)
    if (text === this.noted && !isTime) return
    this.noted = text
    this.timer ??= setInterval(() => this.note(true), NOTE_EVERY_MS)
    settings.work = cutOffSchema.parse({ ...work, at: Date.now(), by: 'unknown' })
  }

  /** Goes on with everything, or only stops talking about it. */
  async end(goesOn: boolean): Promise<void> {
    const { earlier } = this
    this.forget()
    if (!earlier || !goesOn) return
    const ids = this.waiting(earlier)
    const single = this.single(earlier)
    // The queue waits until the recording is saved.
    if (single && earlier.single?.isLive) await this.downloads.saveRecording(single.id)
    else if (single) this.queue.saveAgain({ id: single.videoId, title: single.title }, single)
    if (ids.length > 0) this.queue.startOnly(...ids)
  }

  /** Grabmux is closed in the usual way, and the user knows what was running. */
  close(): void {
    this.takeBack()
  }

  private takeBack(): void {
    clearInterval(this.timer)
    this.timer = undefined
    if (this.noted) this.options.settings.work = null
    this.noted = ''
  }

  private forget(): void {
    this.earlier = null
    this.options.settings.cutOff = null
  }

  private waiting({ items }: CutOff): number[] {
    return this.options.queue
      .list()
      .filter(({ id, state }) => state === 'waiting' && items.includes(id))
      .map(({ id }) => id)
  }

  /** The one that was started without the queue. */
  private single({ single }: CutOff) {
    return single && this.options.unfinished.list().find((one) => one.videoId === single.videoId)
  }

  private async askWhy(left: CutOff, howEnded: NonNullable<Options['howEnded']>): Promise<void> {
    const end = await howEnded()
    // Android also remembers earlier ends. This one was after the last note.
    if (!end || end.at < left.at - 1000 || this.earlier?.at !== left.at) return
    this.earlier = { ...left, ...end }
    this.options.settings.cutOff = this.earlier
    this.onChange()
  }
}
