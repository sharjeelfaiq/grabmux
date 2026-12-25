import type { QueueState } from '@shared/api'
import { canTryAgain, failureMessage, type Failure, type FailureKind } from '@shared/failures'
import { BlockedSites } from './blocked-sites'
import type { RemovedRow } from '../database/removed-rows'
import type { DownloadChoice } from '../downloads/job'
import { whoseTurn } from './next-item'
import { siteOf } from '@shared/sites'
import type { QueueStore, SavedQueueItem } from './queue-store'

export type QueueOutcome =
  | { result: 'saved'; missingSubtitles?: string[]; isHeldBack?: boolean }
  /** The user cancelled this one. It can go on later if its files were kept. */
  | { result: 'cancelled'; keptFiles?: boolean }
  /** It keeps its place, and goes on when it may be downloaded again. */
  | { result: 'held' }
  /** The message replaces the usual one for this failure. */
  | { result: 'failed'; failure: Failure; message?: string }

/** What happened between the start and the end of the queue. */
export interface QueueRun {
  saved: number
  failed: number
  stop: QueueState['stop']
}

/**
 * These say something about the connection or this device, and nothing about the video. The next
 * one would fail in the same way.
 */
const STOPS_THE_QUEUE: ReadonlySet<FailureKind> = new Set<FailureKind>([
  'network',
  'disk-full',
  'folder',
  'engine',
])

interface QueueParts {
  /** Between two videos of one site. */
  pauseMs?: number
  /** Downloads one item. It calls onJob when progress reports begin. */
  run: (item: SavedQueueItem, onJob: (jobId: string) => void) => Promise<QueueOutcome>
  onChange: (state: QueueState) => void
  onEnd?: (run: QueueRun) => void
  /** Whether the connection is free for downloads. */
  mayDownload?: () => boolean | Promise<boolean>
  /** Called when this one is the first to wait for the connection. */
  onHold?: (item: SavedQueueItem, isNew: boolean) => void
  /** What the window should know about the waiting. */
  describeHold?: (id: number) => QueueState['hold']
}

/** Runs the waiting downloads in order, one at a time, after the user starts it. */
export class DownloadQueue {
  private stop: QueueState['stop'] = null
  private running = false
  private closed = false
  /** The first of those that wait for the connection. It is running again when the wait ends. */
  private held: number | null = null
  /** The user allowed these to use a connection that costs data. */
  private readonly allowed = new Set<number>()
  private saved = 0
  private failed = 0
  /** While it runs only for some videos. Undefined when it takes every one that waits. */
  private onlyThese: Set<number> | undefined
  private readonly sites: BlockedSites
  private endPause: (() => void) | undefined
  private readonly jobs = new Map<number, string>()
  private readonly missingSubtitles = new Map<number, string[]>()
  private readonly heldBack = new Set<number>()
  private readonly logs = new Map<number, string>()
  private readonly removed: { row: RemovedRow; wasCancelled: boolean }[] = []

  constructor(
    private readonly store: QueueStore,
    private readonly parts: QueueParts,
  ) {
    this.sites = new BlockedSites(parts.pauseMs ?? 0)
    store.restore()
  }

  /** Not while the downloads wait for the connection. */
  get isRunning(): boolean {
    return this.running
  }

  get isWaiting(): boolean {
    return this.held !== null
  }

  private get isActive(): boolean {
    return this.running || this.isWaiting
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
    const hold = this.held === null ? null : (this.parts.describeHold?.(this.held) ?? null)
    return { items, isRunning: this.isActive, stop: this.stop, hold, blocked: this.sites.list() }
  }

  add(...input: Parameters<QueueStore['add']>): number {
    const id = this.store.add(...input)
    // Something is being saved already, so what is added takes its turn.
    this.onlyThese?.add(id)
    this.report()
    return id
  }

  private isStarted(id: number): boolean {
    return this.isActive && (!this.onlyThese || this.onlyThese.has(id))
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
    this.goOn()
  }

  /** Takes out a download, unless it is running. */
  remove(id: number): boolean {
    const item = this.store.list().find((item) => item.id === id)
    if (!item || item.state === 'running') return false
    this.takeOut(id)
    this.report()
    this.goOn()
    return true
  }

  private takeOut(id: number, wasCancelled = false): void {
    const row = this.store.remove(id)
    this.jobs.delete(id)
    if (row) this.removed.push({ row, wasCancelled })
  }

  /**
   * Brings back what was removed since the last call of forgetRemoved, each one to its place. One
   * that was cancelled goes on.
   */
  restore(): void {
    const cancelled: number[] = []
    for (const { row, wasCancelled } of this.removed.splice(0)) {
      const id = this.store.putBack(row)
      if (wasCancelled) cancelled.push(id)
    }
    this.report()
    cancelled.forEach((id) => this.startOnly(id))
  }

  forgetRemoved(): void {
    this.removed.length = 0
  }

  /** Changes what is saved of those that are not being saved now. Answers with their number. */
  change(ids: readonly number[], choose: (item: SavedQueueItem) => DownloadChoice): number {
    const items = this.store
      .list()
      .filter(({ id, state }) => ids.includes(id) && (state === 'waiting' || state === 'failed'))
    for (const item of items) {
      const { quality, subtitles } = choose(item)
      this.store.change(item.id, quality, subtitles)
    }
    this.report()
    return items.length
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
    this.beginOrReport()
  }

  /** Saves this one, and leaves alone what the user has not started. */
  startOnly(id: number): void {
    if (this.isActive) this.onlyThese?.add(id)
    else this.onlyThese = new Set([id])
    this.beginOrReport()
  }

  /** Lets this one use a connection that costs data. */
  allowData(id: number): void {
    this.allowed.add(id)
    this.goOn()
  }

  mayUseData(id: number): boolean {
    return this.allowed.has(id)
  }

  /** Looks again whether one of the waiting downloads may run now. */
  goOn(): void {
    if (this.isWaiting && !this.running) this.work()
  }

  private beginOrReport(): void {
    if (this.running) return this.report()
    if (this.closed) return
    if (!this.isWaiting) {
      this.stop = null
      this.sites.clear()
      this.saved = 0
      this.failed = 0
    }
    this.work()
  }

  private work(): void {
    if (this.closed) return
    const wasWaiting = this.isWaiting
    this.running = true
    void this.runAll()
      .catch(() => {
        // The database could not be read or written.
        const failure: Failure = { kind: 'unknown', log: null }
        this.stop = { failure, message: failureMessage(failure) }
      })
      .then((held) => {
        this.running = false
        this.held = held?.id ?? null
        if (!held) this.onlyThese = undefined
        if (this.closed) return
        this.report()
        if (!held) this.parts.onEnd?.({ saved: this.saved, failed: this.failed, stop: this.stop })
        else this.parts.onHold?.(held, !wasWaiting)
      })
  }

  /** Nothing is saved after this, so an interrupted item waits again after a restart. */
  close(): void {
    this.closed = true
    this.endPause?.()
  }

  /** Answers with the first download that has to wait for the connection, if there is one. */
  private async runAll(): Promise<SavedQueueItem | undefined> {
    while (!this.closed && !this.stop) {
      const answer = this.parts.mayDownload?.() ?? true
      const isFree = typeof answer === 'boolean' ? answer : await answer
      const { next: item, held } = whoseTurn(
        this.store.list(),
        (id) => this.isStarted(id),
        (id) => isFree || this.allowed.has(id),
        (videoId) => this.sites.has(videoId),
      )
      if (!item) {
        if (!held) this.stopIfBlocked()
        return held
      }
      this.held = null
      const pause = this.sites.pauseFor(item.videoId)
      if (pause > 0) {
        await this.wait(pause)
        // Another one may be first now, or none.
        continue
      }
      this.store.setState(item.id, 'running')
      this.report()
      const outcome = await this.parts
        .run(item, (jobId) => {
          this.jobs.set(item.id, jobId)
          this.report()
        })
        .catch((): QueueOutcome => ({ result: 'failed', failure: { kind: 'unknown', log: null } }))
      if (this.closed) return
      this.sites.asked(item.videoId)
      this.finish(item, outcome)
      this.report()
    }
  }

  private wait(ms: number): Promise<void> {
    return new Promise((done) => {
      const timer = setTimeout(done, ms)
      this.endPause = () => {
        clearTimeout(timer)
        done()
      }
    })
  }

  /** Nothing is left but videos of sites that refused. The user may have removed those too. */
  private stopIfBlocked(): void {
    const isLeft = (id: string) =>
      this.store.list().some(({ state, videoId }) => state === 'waiting' && siteOf(videoId) === id)
    this.stop = this.sites.list().find(({ site }) => isLeft(site)) ?? null
  }

  private finish({ id, videoId }: SavedQueueItem, outcome: QueueOutcome): void {
    if (outcome.result === 'saved') {
      this.saved++
      this.missingSubtitles.set(id, outcome.missingSubtitles ?? [])
      if (outcome.isHeldBack) this.heldBack.add(id)
      return this.store.setState(id, 'done')
    }
    this.jobs.delete(id)
    if (outcome.result === 'cancelled') {
      if (outcome.keptFiles) this.takeOut(id, true)
      else this.store.remove(id)
      return
    }
    if (outcome.result === 'held') return this.store.setState(id, 'waiting')
    const { failure, message = failureMessage(failure) } = outcome
    const isBlocked = this.sites.add(videoId, { failure, message })
    if (!isBlocked && !STOPS_THE_QUEUE.has(failure.kind)) {
      this.failed++
      if (failure.log) this.logs.set(id, failure.log)
      return this.store.setState(id, 'failed', failure.kind)
    }
    this.store.setState(id, 'waiting')
    if (!isBlocked) this.stop = { failure, message }
  }

  private report(): void {
    this.parts.onChange(this.state())
  }
}
