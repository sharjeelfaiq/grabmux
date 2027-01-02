import type { QueueState } from '@shared/api'
import { isSamePart } from '@shared/facts/parts/part'
import { canTryAgain, failureMessage, isAboutDevice } from '@shared/facts/problems/failures'
import { BlockedSites } from './blocked-sites'
import type { DownloadChoice } from '@shared/backend/downloads/job'
import { ItemFacts } from './item-facts'
import { newOrder, type Move } from './new-order'
import { Pause } from './pause'
import { whoseTurn } from './next-item'
import type { QueueOutcome, QueueParts } from './queue-parts'
import { stopAfter } from './stop-after'
import { RemovedItems } from './removed-items'
import type { QueueStore, SavedQueueItem } from './queue-store'

/** Runs the waiting downloads in order, one at a time, after the user starts it. */
export class DownloadQueue {
  private stop: QueueState['stop'] = null
  private running = false
  private closed = false
  /** The first of those that wait for the connection. It is running again when the wait ends. */
  private held: number | null = null
  /** These may use a connection that costs data. */
  private readonly allowed = new Set<number>()
  private saved = 0
  private failed = 0
  /** While only some run. */
  private onlyThese: Set<number> | undefined
  /** The videos of these lists wait until the user goes on with them. */
  private readonly paused = new Set<number>()
  private readonly sites: BlockedSites
  private readonly pause = new Pause()
  /** Nothing more is started in this run. */
  private isEnding = false
  private readonly facts = new ItemFacts()
  private ended: { item: SavedQueueItem; outcome: QueueOutcome } | null = null
  private readonly removed: RemovedItems

  constructor(
    private readonly store: QueueStore,
    private readonly parts: QueueParts,
  ) {
    this.sites = new BlockedSites(parts.pauseMs ?? 0, parts.earlierBlock)
    this.removed = new RemovedItems(store)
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
      isStarted: item.state === 'waiting' && this.isStarted(item),
      ...this.facts.of(item.id),
      isByItself: this.parts.isByItself?.(item),
    }))
    const groups = this.store.groups.list().map(({ id, name, saved }) => ({ id, name, saved }))
    const hold = this.held === null ? null : (this.parts.describeHold?.(this.held) ?? null)
    const { isActive: isRunning, stop } = this
    return {
      items,
      groups,
      isRunning,
      stop,
      hold,
      blocked: this.sites.list(),
      ...this.parts.plans?.(),
    }
  }

  add(...input: Parameters<QueueStore['add']>): number {
    const id = this.store.add(...input)
    // Something is being saved, so this takes its turn.
    this.onlyThese?.add(id)
    this.report()
    return id
  }

  private isStarted({ id, groupId }: SavedQueueItem): boolean {
    if (groupId !== null && this.paused.has(groupId)) return false
    return this.isActive && (!this.onlyThese || this.onlyThese.has(id))
  }

  /** One report for all of them. */
  addAll(...input: Parameters<QueueStore['addAll']>): number[] {
    const ids = this.store.addAll(...input)
    ids.forEach((id) => this.onlyThese?.add(id))
    this.report()
    return ids
  }

  describe(...input: Parameters<QueueStore['describe']>): void {
    this.store.describe(...input)
    this.report()
  }

  /** Only waiting downloads have a place that can change. */
  move(move: Move): void {
    const order = newOrder(this.store.list(), move)
    if (!order) return
    this.store.arrange(order)
    this.report()
    this.goOn()
  }

  /** Takes out these without the one that is running. Answers with their numbers. */
  remove(ids: readonly number[]): number[] {
    const items = this.store
      .list()
      .filter(({ id, state }) => ids.includes(id) && state !== 'running')
    const goOn = items.filter((item) => item.state === 'waiting' && this.isStarted(item))
    this.takeOut(items, goOn)
    this.report()
    this.goOn()
    return items.map(({ id }) => id)
  }

  /** The second ones go on when the user wants them back. */
  private takeOut(items: readonly { id: number }[], goOn: readonly { id: number }[]): void {
    this.removed.take(
      items.map(({ id }) => id),
      goOn.map(({ id }) => id),
    )
    items.forEach(({ id }) => this.facts.setJob(id, null))
  }

  /** Brings back what was removed since forgetRemoved, to its place. What was started goes on. */
  restore(): void {
    const goOn = this.removed.putBack()
    this.report()
    if (goOn.length > 0) this.startOnly(...goOn)
  }

  forgetRemoved(): void {
    this.removed.forget()
  }

  /** While a list is paused, no more of its videos are started. */
  setPaused(groupId: number, isPaused: boolean): void {
    if (isPaused) this.paused.add(groupId)
    else this.paused.delete(groupId)
    this.report()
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
    this.waitAgain(id)
    this.onlyThese?.add(id)
    this.report()
    if (!items.some(({ state }) => state === 'waiting')) this.start()
  }

  /** Those that failed wait for their turn once more. */
  waitAgain(...ids: number[]): void {
    for (const id of ids) {
      this.facts.setLog(id, null)
      this.store.setState(id, 'waiting')
    }
  }

  /** Saves a video with these choices, and leaves alone what the user has not started. */
  saveAgain(video: { id: string; title: string }, { quality, subtitles }: DownloadChoice): void {
    const known = this.store
      .list()
      .filter((item) => item.videoId === video.id && isSamePart(item.quality.part, quality.part))
    if (known.some(({ state }) => state === 'running')) return
    const present = known.find(({ state }) => state === 'waiting' || state === 'failed')
    const id = present?.id ?? this.store.add(video, quality, subtitles)
    if (present) this.store.change(id, quality, subtitles)
    this.waitAgain(id)
    this.startOnly(id)
  }

  /** Answers at once, and goes on until none is waiting. */
  start(): void {
    this.onlyThese = undefined
    this.paused.clear()
    this.beginOrReport()
  }

  /** Saves these, and leaves alone what the user has not started. */
  startOnly(...ids: number[]): void {
    if (this.isActive) ids.forEach((id) => this.onlyThese?.add(id))
    else this.onlyThese = new Set(ids)
    this.beginOrReport()
  }

  /** Lets this one use a connection that costs data. */
  allowData(id: number): void {
    this.allowed.add(id)
    this.goOn()
  }

  forgetAllowed(): void {
    this.allowed.clear()
  }

  mayUseData(id: number): boolean {
    return this.allowed.has(id) && !this.parts.isMissing?.()
  }

  /** Looks again whether one that waits may run now. */
  goOn(): void {
    if (this.isWaiting && !this.running) this.work()
  }

  /** The user starts it again. The one that is running has to be stopped too. */
  end(): void {
    this.isEnding = true
    this.pause.end()
    if (this.running) return
    this.held = null
    this.onlyThese = undefined
    this.report()
  }

  forgetStop(): void {
    this.stop = null
    this.sites.clear()
  }

  private beginOrReport(): void {
    this.isEnding = false
    if (this.running) return this.report()
    if (this.closed) return
    if (!this.isWaiting) {
      this.forgetStop()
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
      .catch((error: unknown) => {
        // The database could not be read or written.
        this.stop = stopAfter(error)
      })
      .then((held) => {
        this.running = false
        this.held = held?.id ?? null
        if (!held) this.onlyThese = undefined
        if (this.closed) return
        this.report()
        const { saved, failed, stop, isEnding: isPaused } = this
        if (!held) this.parts.onEnd?.({ saved, failed, stop, isPaused })
        else this.parts.onHold?.(held, !wasWaiting)
      })
  }

  /** Nothing is saved after this. An interrupted item waits again later. */
  close(): void {
    this.closed = true
    this.pause.end()
  }

  /** Answers with the first that has to wait for the connection. */
  private async runAll(): Promise<SavedQueueItem | undefined> {
    this.finishEnded()
    while (!this.closed && !this.stop && !this.isEnding) {
      const answer = this.parts.mayDownload?.() ?? true
      const isFree = typeof answer === 'boolean' ? answer : await answer
      const { next: item, held } = whoseTurn(
        this.store.list(),
        (item) => this.isStarted(item),
        (id) => isFree || this.mayUseData(id),
        (videoId) => this.sites.has(videoId),
      )
      if (!item) {
        if (!held) this.stop = this.sites.firstOf(this.store.list())
        return held
      }
      this.held = null
      const pause = this.sites.pauseFor(item.videoId)
      if (pause > 0) {
        await this.pause.begin(pause)
        // Another one may be first now, or none.
        continue
      }
      this.store.setState(item.id, 'running')
      this.report()
      const outcome = await this.parts
        .run(item, (jobId) => {
          this.facts.setJob(item.id, jobId)
          this.report()
        })
        .catch((error): QueueOutcome => ({ result: 'failed', ...stopAfter(error) }))
      if (this.closed) return
      this.sites.asked(item.videoId, outcome.result)
      this.ended = { item, outcome }
      this.finishEnded()
      this.report()
    }
  }

  /** If the drive was full, it is done when the user goes on. */
  private finishEnded(): void {
    if (this.ended) this.finish(this.ended.item, this.ended.outcome)
    this.ended = null
  }

  private finish({ id, videoId, groupId }: SavedQueueItem, outcome: QueueOutcome): void {
    if (outcome.result === 'saved') {
      this.store.setState(id, 'done')
      if (groupId !== null) this.store.groups.countSaved(groupId)
      this.saved++
      return this.facts.saved(id, outcome)
    }
    this.facts.setJob(id, null)
    if (outcome.result === 'cancelled') {
      if (outcome.keptFiles) this.takeOut([{ id }], [{ id }])
      else this.store.remove([id])
      return
    }
    if (outcome.result === 'held') {
      if (outcome.pausesList && groupId !== null) this.paused.add(groupId)
      return this.store.setState(id, 'waiting')
    }
    const { failure, message = failureMessage(failure) } = outcome
    const isBlocked = this.sites.add(videoId, { failure, message })
    if (!isBlocked && !isAboutDevice(failure.kind)) {
      this.failed++
      this.facts.setLog(id, failure.log)
      this.store.setState(id, 'failed', failure.kind)
      // Its title may be known only now.
      const item = this.store.list().find((item) => item.id === id)
      if (item) this.parts.onFailed?.(item, failure)
      return
    }
    this.store.setState(id, 'waiting')
    if (!isBlocked) this.stop = { failure, message }
  }

  report(): void {
    this.parts.onChange(this.state())
  }
}
