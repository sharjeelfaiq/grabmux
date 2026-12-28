import type { QueueSchedule } from '@shared/api'
import type { SettingsStore } from '@shared/backend/database/settings'

/** The system can be slow, or busy with waking up. After this, the user is asked. */
const LATE_MS = 5 * 60 * 1000
/** How long the system has to wake Grabmux, if only that may start the work. */
const CALL_MS = 60 * 1000
/** A timer for a whole night would stand still while the device sleeps, or run on after its clock was set. */
const LOOK_EVERY_MS = 10_000

interface ScheduleParts {
  settings: Pick<SettingsStore, 'schedule'>
  start: () => void
  /** Stops the running download and keeps its files. Nothing more is started. */
  pause: () => void
  isRunning: () => boolean
  onChange: () => void
  /** Whether Grabmux may begin work now without being called by the system. */
  mayStart?: (() => boolean) | undefined
  /** The system has opened Grabmux for this, and calls soon. */
  isWoken?: boolean | undefined
  /** Replaced in tests. */
  now?: () => number
}

/** Starts the waiting queue at a time that the user chose, once, and pauses it at another. */
export class Schedule {
  private timer: ReturnType<typeof setInterval> | undefined
  private readonly now: () => number

  constructor(private readonly parts: ScheduleParts) {
    this.now = parts.now ?? Date.now
    const { state } = this
    // While Grabmux was closed, nothing was started, and nothing is running now.
    if (state?.phase === 'waiting' && state.startAt <= this.now() && !parts.isWoken)
      this.keep({ ...state, phase: 'missed' })
    else if (state && state.phase !== 'waiting' && state.phase !== 'missed') this.keep(null)
    this.watch()
  }

  get state(): QueueSchedule | null {
    return this.parts.settings.schedule
  }

  /** Whether the device has to stay awake for it. */
  get needsDevice(): boolean {
    return this.state?.phase === 'waiting' && this.state.staysAwake
  }

  /** Answers whether these times make sense. */
  set(times: Pick<QueueSchedule, 'startAt' | 'pauseAt' | 'staysAwake'>): boolean {
    const { startAt, pauseAt } = times
    if (startAt <= this.now() || (pauseAt !== null && pauseAt <= startAt)) return false
    this.change({ ...times, phase: 'waiting' })
    return true
  }

  clear(): void {
    if (this.state) this.change(null)
  }

  /** The user has started the queue without waiting for the time. A pause that comes later stays. */
  startedByHand(): void {
    const { state } = this
    if (!state) return
    const { pauseAt } = state
    this.change(pauseAt !== null && pauseAt > this.now() ? { ...state, phase: 'running' } : null)
  }

  /** There is nothing left to pause. */
  queueEnded(): void {
    if (this.state?.phase === 'running') this.change(null)
  }

  /** Looks at the clock. The system calls it too, when it has woken Grabmux for this. */
  look(isCalled = false): void {
    const { state } = this
    const now = this.now()
    if (state?.phase === 'waiting' && now >= state.startAt) {
      const mayStart = isCalled || (this.parts.mayStart?.() ?? true)
      const isLate = now > state.startAt + (mayStart ? LATE_MS : CALL_MS)
      if (isLate) return this.change({ ...state, phase: 'missed' })
      if (!mayStart) return
      // First, so that nothing can start it twice.
      this.change(state.pauseAt === null ? null : { ...state, phase: 'running' })
      this.parts.start()
    } else if (state?.phase === 'running' && state.pauseAt !== null && now >= state.pauseAt) {
      const wasRunning = this.parts.isRunning()
      this.change(wasRunning ? { ...state, phase: 'paused' } : null)
      if (wasRunning) this.parts.pause()
    }
  }

  close(): void {
    clearInterval(this.timer)
  }

  private change(state: QueueSchedule | null): void {
    this.keep(state)
    this.watch()
    this.parts.onChange()
  }

  private keep(state: QueueSchedule | null): void {
    this.parts.settings.schedule = state
  }

  private watch(): void {
    clearInterval(this.timer)
    const phase = this.state?.phase
    if (phase !== 'waiting' && phase !== 'running') return
    this.timer = setInterval(() => this.look(), LOOK_EVERY_MS)
  }
}
