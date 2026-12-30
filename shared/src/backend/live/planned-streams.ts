import type { Failure } from '@shared/facts/problems/failures'
import { explain } from '@shared/facts/problems/failures'
import { MAX_PLANNED, type Planned, type PlannedFacts } from '@shared/facts/live/planned'
import type { Moment } from '@shared/facts/app/sounds'
import { AWAKE_BEFORE_MS } from '@platform/system'
import type { SettingsStore } from '@shared/backend/database/settings'
import type { Notice } from '@shared/backend/app/notices'
import type { KnownVideo } from '@shared/backend/video/readings'

const MINUTE = 60 * 1000
const HOUR = 60 * MINUTE
/** Someone may move the start, and the user should see that before. */
const FIRST_LOOK_MS = HOUR
/** After this without a look, much of the stream is gone already, and the user is asked. */
const LATE_MS = 10 * MINUTE
/** A premiere takes as long as the video, so it is not there before. */
const PREMIERE_MS = 10 * MINUTE
/** How long Grabmux goes on looking after the start. */
const PATIENCE_MS = { stream: 3 * HOUR, premiere: 12 * HOUR }
/** A timer for hours would stand still while the device sleeps. */
const TICK_MS = 10_000

/** What YouTube says now. */
export type Found =
  | { status: 'planned'; startsAt: number }
  | { status: 'live' | 'finished'; video: KnownVideo }
  | { status: 'failed'; failure: Failure }

interface PlannedParts {
  settings: Pick<SettingsStore, 'planned'>
  /** Why there is no sense in looking now. */
  obstacle: (item: Planned) => Promise<string | undefined>
  /** Answers with nothing when Grabmux is closing. */
  read: (videoId: string) => Promise<Found | undefined>
  /** Records a stream from now on. Answers with a problem or nothing. */
  record: (video: KnownVideo) => Promise<string | undefined>
  save: (video: KnownVideo) => void
  onChange: () => void
  notify: (notice: Notice) => void
  /** The system has opened Grabmux for one of them, and calls soon. */
  isWoken?: boolean | undefined
  /** Replaced in tests. */
  now?: () => number
}

/** Waits for streams and premieres. It looks only around their start, and with pauses. */
export class PlannedStreams {
  /** When to look at each one next. */
  private readonly due = new Map<string, number>()
  private looking: string | undefined
  private timer: ReturnType<typeof setInterval> | undefined
  private wasNeeded = false
  /** Before, nobody can be told anything. */
  private isReady = false
  private readonly now: () => number

  constructor(private readonly parts: PlannedParts) {
    this.now = parts.now ?? Date.now
    const now = this.now()
    for (const item of this.active) {
      // The system wakes Grabmux also for a later look.
      const isDue = parts.isWoken === true && item.startsAt <= now
      this.due.set(item.videoId, isDue ? now : this.firstLook(item))
    }
    if (!parts.isWoken) this.endMissed()
    this.watch()
    this.isReady = true
  }

  get items(): Planned[] {
    return this.parts.settings.planned
  }

  private get active(): Planned[] {
    return this.items.filter(({ phase }) => phase !== 'over')
  }

  /** When the system has to wake Grabmux, if it can. */
  get nextLook(): number | undefined {
    return this.active.length > 0 ? Math.min(...this.due.values()) : undefined
  }

  /** Whether the device has to stay awake for it. */
  get needsDevice(): boolean {
    const { nextLook } = this
    const isNear = nextLook !== undefined && nextLook - this.now() <= AWAKE_BEFORE_MS
    return this.looking !== undefined || isNear
  }

  /** False if there are too many already. */
  add(facts: PlannedFacts): boolean {
    const others = this.items.filter(({ videoId }) => videoId !== facts.videoId)
    if (others.length >= MAX_PLANNED) return false
    const item: Planned = { ...facts, phase: 'waiting' }
    this.due.set(item.videoId, this.firstLook(item))
    this.keep([...others, item])
    return true
  }

  remove(videoId: string): null {
    this.due.delete(videoId)
    this.keep(this.items.filter((item) => item.videoId !== videoId))
    return null
  }

  /** Looks at the one that is due. The system calls it too, when it has woken Grabmux for this. */
  look(): void {
    if (this.looking !== undefined) return
    this.endMissed()
    const now = this.now()
    const item = this.active.find(({ videoId }) => this.dueOf(videoId) <= now)
    if (item) {
      this.looking = item.videoId
      this.changed()
      void this.lookAt(item)
        .catch(() => this.later(item, explain('unknown').title))
        .finally(() => {
          this.looking = undefined
          this.changed()
        })
    } else if (this.wasNeeded !== this.needsDevice) this.changed()
  }

  close(): void {
    clearInterval(this.timer)
  }

  private dueOf(videoId: string): number {
    return this.due.get(videoId) ?? 0
  }

  private firstLook({ startsAt, isPremiere }: PlannedFacts): number {
    if (startsAt - FIRST_LOOK_MS > this.now()) return startsAt - FIRST_LOOK_MS
    return startsAt + (isPremiere ? PREMIERE_MS : 0)
  }

  private async lookAt(item: Planned): Promise<void> {
    const { videoId, isPremiere } = item
    const obstacle = await this.parts.obstacle(item)
    if (obstacle !== undefined) return this.later(item, obstacle)
    const found = await this.parts.read(videoId)
    // The user may have cancelled it meanwhile.
    if (!found || !this.active.some((one) => one.videoId === videoId)) return
    switch (found.status) {
      case 'planned':
        return this.later({ ...item, startsAt: found.startsAt })
      case 'failed': {
        const { kind, site } = found.failure
        const { title } = explain(kind, site)
        // It has ended, and YouTube is still making the video of it.
        if (kind === 'live') return isPremiere ? this.later(item) : this.end(item, 'ended')
        return kind === 'network' ? this.later(item, title) : this.end(item, 'failed', title)
      }
      case 'live': {
        if (isPremiere) return this.later(item)
        const problem = await this.parts.record(found.video)
        if (problem !== undefined) return this.end(item, 'failed', problem)
        this.tell('Recording a stream', item, 'A recording begins')
        this.remove(videoId)
        return
      }
      case 'finished':
        // Only what can be seen from its start on is worth a recording.
        if (!isPremiere) return this.end(item, 'ended')
        this.parts.save(found.video)
        this.remove(videoId)
    }
  }

  /** It is not there yet. */
  private later(item: Planned, message?: string): void {
    const { videoId, startsAt, isPremiere } = item
    const now = this.now()
    const passed = now - startsAt
    if (passed < 0) {
      this.due.set(videoId, this.firstLook(item))
      return this.change({ ...item, phase: 'waiting', message: undefined })
    }
    if (passed > PATIENCE_MS[isPremiere ? 'premiere' : 'stream']) {
      return this.end(item, 'not-started')
    }
    this.due.set(videoId, now + pauseAfter(passed, isPremiere))
    this.change({ ...item, phase: 'late', message })
  }

  private end(item: Planned, end: Planned['end'], message?: string): void {
    this.due.delete(item.videoId)
    this.change({ ...item, phase: 'over', end, message })
    this.tell('A stream was not recorded', item, 'A planned stream was not recorded')
  }

  private tell(title: string, { title: body }: Planned, moment: Moment): void {
    if (this.isReady) this.parts.notify({ title, body, page: 'download', moment })
  }

  /** While Grabmux was closed or the device was asleep, nobody looked. */
  private endMissed(): void {
    const latest = this.now() - LATE_MS
    for (const item of this.active) {
      const isMissed = this.dueOf(item.videoId) < latest && item.startsAt < latest
      if (isMissed && !item.isPremiere) this.end(item, 'missed')
    }
  }

  private change(item: Planned): void {
    this.keep(this.items.map((one) => (one.videoId === item.videoId ? item : one)))
  }

  private keep(items: Planned[]): void {
    this.parts.settings.planned = items
    this.watch()
    this.changed()
  }

  private changed(): void {
    if (!this.isReady) return
    this.wasNeeded = this.needsDevice
    this.parts.onChange()
  }

  private watch(): void {
    clearInterval(this.timer)
    if (this.active.length > 0) this.timer = setInterval(() => this.look(), TICK_MS)
  }
}

/** Many streams begin some minutes late. Later, looking often has no sense. */
function pauseAfter(passed: number, isPremiere: boolean): number {
  if (isPremiere || passed > HOUR) return 10 * MINUTE
  return (passed < 5 * MINUTE ? 1 : passed < 30 * MINUTE ? 3 : 5) * MINUTE
}
