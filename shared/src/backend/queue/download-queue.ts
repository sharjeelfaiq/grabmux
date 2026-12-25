import type { QueueState } from '@shared/api'
import { canTryAgain, failureMessage, type Failure, type FailureKind } from '@shared/failures'
import { nextItem } from './next-item'
import type { QueueStore, SavedQueueItem } from './queue-store'

export type QueueOutcome =
  | { result: 'saved'; missingSubtitles?: string[]; isHeldBack?: boolean }
  /** The user cancelled this one. */
  | { result: 'cancelled' }
  /** The message replaces the usual one for this failure. */
  | { result: 'failed'; failure: Failure; message?: string }

/** What happened between the start and the end of the queue. */
export interface QueueRun {
  saved: number
  failed: number
  stop: QueueState['stop']
}

/**
 * These say something about YouTube, the connection or this PC, and nothing about
 * the video. The next one would fail in the same way, or make a block worse.
 */
const STOPS_THE_QUEUE: ReadonlySet<FailureKind> = new Set<FailureKind>([
  'bot-check',
  'rate-limit',
  'network',
  'disk-full',
  'folder',
  'engine',
])

/** Runs the waiting downloads in order, one at a time, after the user starts it. */
export class DownloadQueue {
  private stop: QueueState['stop'] = null
  private running = false
  private closed = false
  private saved = 0
  private failed = 0
  /** While it runs only for some videos. Undefined when it takes every one that waits. */
  private onlyThese: Set<number> | undefined
  private readonly jobs = new Map<number, string>()
  private readonly missingSubtitles = new Map<number, string[]>()
  private readonly heldBack = new Set<number>()
  private readonly logs = new Map<number, string>()

  constructor(
    private readonly store: QueueStore,
    /** Downloads one item. It calls onJob when progress reports begin. */
    private readonly run: (
      item: SavedQueueItem,
      onJob: (jobId: string) => void,
    ) => Promise<QueueOutcome>,
    private readonly onChange: (state: QueueState) => void,
    private readonly onEnd: (run: QueueRun) => void = () => undefined,
  ) {
    store.restore()
  }

  get isRunning(): boolean {
    return this.running
  }

  state(): QueueState {
    const items = this.store.list().map((item) => ({
      ...item,
      isStarted: item.state === 'waiting' && this.isStarted(item.id),
      jobId: this.jobs.get(item.id) ?? null,
      missingSubtitles: this.missingSubtitles.get(item.id) ?? [],
      isHeldBack: this.heldBack.has(item.id),
      log: this.logs.get(item.id) ?? null,
    }))
    return { items, isRunning: this.running, stop: this.stop }
  }

  add(...input: Parameters<QueueStore['add']>): number {
    const id = this.store.add(...input)
    // Something is being saved already, so what is added takes its turn.
    this.onlyThese?.add(id)
    this.report()
    return id
  }

  private isStarted(id: number): boolean {
    return this.running && (!this.onlyThese || this.onlyThese.has(id))
  }

  /** One report for all of them. */
  addAll(...input: Parameters<QueueStore['addAll']>): void {
    this.store.addAll(...input).forEach((id) => this.onlyThese?.add(id))
    this.report()
  }

  describe(...input: Parameters<QueueStore['describe']>): void {
    this.store.describe(...input)
    this.report()
  }

  /** Only waiting downloads have a place that can change. */
  move(id: number, to: 'up' | 'down'): void {
    const waiting = this.store.list().filter(({ state }) => state === 'waiting')
    const index = waiting.findIndex((item) => item.id === id)
    const other = index < 0 ? undefined : waiting[index + (to === 'up' ? -1 : 1)]
    if (!other) return
    this.store.swap(id, other.id)
    this.report()
  }

  /** Takes out a download, unless it is running. */
  remove(id: number): boolean {
    const item = this.store.list().find((item) => item.id === id)
    if (!item || item.state === 'running') return false
    this.store.remove(id)
    this.jobs.delete(id)
    this.logs.delete(id)
    this.report()
    return true
  }

  /** Never starts other videos that the user has not started yet. */
  retry(id: number): void {
    const items = this.store.list()
    const item = items.find((item) => item.id === id)
    if (item?.state !== 'failed' || !canTryAgain(item.failure ?? 'unknown')) return
    this.logs.delete(id)
    this.store.setState(id, 'waiting')
    this.onlyThese?.add(id)
    this.report()
    if (!items.some(({ state }) => state === 'waiting')) this.start()
  }

  /** Answers at once. The downloads go on until none is waiting. */
  start(): void {
    this.onlyThese = undefined
    if (this.running) this.report()
    else this.begin()
  }

  /** Saves this one, and leaves alone what the user has not started. */
  startOnly(id: number): void {
    if (this.running) this.onlyThese?.add(id)
    else this.onlyThese = new Set([id])
    if (this.running) this.report()
    else this.begin()
  }

  private begin(): void {
    if (this.closed) return
    this.running = true
    this.stop = null
    this.saved = 0
    this.failed = 0
    void this.work()
      .catch(() => {
        // The database could not be read or written.
        const failure: Failure = { kind: 'unknown', log: null }
        this.stop = { failure, message: failureMessage(failure) }
      })
      .finally(() => {
        this.running = false
        this.onlyThese = undefined
        if (this.closed) return
        this.report()
        this.onEnd({ saved: this.saved, failed: this.failed, stop: this.stop })
      })
  }

  /** Nothing is saved after this, so an interrupted item waits again after a restart. */
  close(): void {
    this.closed = true
  }

  private async work(): Promise<void> {
    while (!this.closed && !this.stop) {
      const item = nextItem(this.store.list(), (id) => this.isStarted(id))
      if (!item) return
      this.store.setState(item.id, 'running')
      this.report()
      const outcome = await this.run(item, (jobId) => {
        this.jobs.set(item.id, jobId)
        this.report()
      }).catch((): QueueOutcome => ({ result: 'failed', failure: { kind: 'unknown', log: null } }))
      if (this.closed) return
      this.finish(item.id, outcome)
      this.report()
    }
  }

  private finish(id: number, outcome: QueueOutcome): void {
    if (outcome.result === 'saved') {
      this.saved++
      this.missingSubtitles.set(id, outcome.missingSubtitles ?? [])
      if (outcome.isHeldBack) this.heldBack.add(id)
      return this.store.setState(id, 'done')
    }
    this.jobs.delete(id)
    if (outcome.result === 'cancelled') return this.store.remove(id)
    const { failure, message = failureMessage(failure) } = outcome
    if (!STOPS_THE_QUEUE.has(failure.kind)) {
      this.failed++
      if (failure.log) this.logs.set(id, failure.log)
      return this.store.setState(id, 'failed', failure.kind)
    }
    this.store.setState(id, 'waiting')
    this.stop = { failure, message }
  }

  private report(): void {
    this.onChange(this.state())
  }
}
