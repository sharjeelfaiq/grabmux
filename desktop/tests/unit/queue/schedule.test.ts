import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { SettingsStore } from '@shared/backend/database/settings'
import { Schedule } from '@shared/backend/queue/schedule'
import { openDatabase } from '../../../src/main/database/open-database'

const HOUR = 60 * 60 * 1000
const MINUTE = 60 * 1000
const EVENING = new Date(2026, 0, 10, 22).getTime()

let settings: SettingsStore
let asked: string[]
let isRunning: boolean
let schedule: Schedule
const open = (more: { mayStart?: () => boolean; isWoken?: boolean } = {}) =>
  new Schedule({
    ...more,
    settings,
    start: () => {
      asked.push('start')
      isRunning = true
    },
    pause: () => void asked.push('pause'),
    isRunning: () => isRunning,
    onChange: () => undefined,
  })
/** The clock goes on and the timers run. */
const pass = (ms: number) => vi.advanceTimersByTime(ms)

beforeEach(() => {
  vi.useFakeTimers({ now: EVENING })
  settings = new SettingsStore(openDatabase(':memory:'), 'C:\\Videos')
  asked = []
  isRunning = false
  schedule = open()
})
afterEach(() => {
  schedule.close()
  vi.useRealTimers()
})
const night = (pauseAt: number | null = null) => ({
  ...{ startAt: EVENING + 4 * HOUR, pauseAt, staysAwake: true },
})

describe('the queue at a chosen time', () => {
  it('starts once', () => {
    expect(schedule.set(night())).toBe(true)
    expect(schedule.needsDevice).toBe(true)
    pass(4 * HOUR - MINUTE)
    expect(asked).toEqual([])
    pass(2 * MINUTE)
    expect(asked).toEqual(['start'])
    expect(schedule.state).toBeNull()
    expect(schedule.needsDevice).toBe(false)
    pass(48 * HOUR)
    expect(asked).toEqual(['start'])
  })

  it('pauses at another time what is still running', () => {
    schedule.set(night(EVENING + 9 * HOUR))
    pass(8 * HOUR)
    expect(schedule.state?.phase).toBe('running')
    pass(HOUR + MINUTE)
    expect(asked).toEqual(['start', 'pause'])
    expect(schedule.state?.phase).toBe('paused')
    schedule.startedByHand()
    expect(schedule.state).toBeNull()
  })

  it('has nothing to pause when the queue has ended before', () => {
    schedule.set(night(EVENING + 9 * HOUR))
    pass(5 * HOUR)
    isRunning = false
    schedule.queueEnded()
    expect(schedule.state).toBeNull()
    pass(5 * HOUR)
    expect(asked).toEqual(['start'])
  })

  it('does not start by itself when the PC was asleep at that time', () => {
    schedule.set(night())
    // The clock goes on while the timers stand still.
    vi.setSystemTime(EVENING + 5 * HOUR)
    pass(MINUTE)
    expect(asked).toEqual([])
    expect(schedule.state?.phase).toBe('missed')
    schedule.startedByHand()
    expect(schedule.state).toBeNull()
  })

  it('does not start by itself when Grabmux was closed at that time', () => {
    schedule.set(night())
    schedule.close()
    vi.setSystemTime(EVENING + 4 * HOUR + 1000)
    schedule = open()
    pass(HOUR)
    expect(asked).toEqual([])
    expect(schedule.state?.phase).toBe('missed')
    // It says so until the user has answered.
    schedule.close()
    schedule = open()
    expect(schedule.state?.phase).toBe('missed')
    schedule.clear()
    expect(schedule.state).toBeNull()
  })

  it('waits for the call of Android while it may not start by itself', () => {
    let isInFront = false
    schedule.close()
    schedule = open({ mayStart: () => isInFront })
    schedule.set(night())
    pass(4 * HOUR + 20_000)
    expect(asked).toEqual([])
    schedule.look(true)
    expect(asked).toEqual(['start'])

    schedule.set({ ...night(), startAt: Date.now() + HOUR })
    isInFront = true
    pass(HOUR + MINUTE)
    expect(asked).toEqual(['start', 'start'])

    // Android never called.
    isInFront = false
    schedule.set({ ...night(), startAt: Date.now() + HOUR })
    pass(HOUR + 2 * MINUTE)
    expect(asked).toEqual(['start', 'start'])
    expect(schedule.state?.phase).toBe('missed')
  })

  it('starts when Android has opened Grabmux for it, unless that was too late', () => {
    schedule.set(night())
    schedule.close()
    vi.setSystemTime(EVENING + 4 * HOUR + 3000)
    schedule = open({ isWoken: true, mayStart: () => false })
    schedule.look(true)
    expect(asked).toEqual(['start'])

    schedule.set({ ...night(), startAt: Date.now() + HOUR })
    schedule.close()
    vi.setSystemTime(Date.now() + 2 * HOUR)
    schedule = open({ isWoken: true, mayStart: () => false })
    schedule.look(true)
    expect(asked).toEqual(['start'])
    expect(schedule.state?.phase).toBe('missed')
  })

  it('starts on time when Grabmux was closed and opened before', () => {
    schedule.set(night())
    schedule.close()
    vi.setSystemTime(EVENING + 3 * HOUR)
    schedule = open()
    pass(HOUR + MINUTE)
    expect(asked).toEqual(['start'])
  })

  it('forgets what was running or paused when Grabmux was closed', () => {
    schedule.set(night(EVENING + 9 * HOUR))
    pass(5 * HOUR)
    schedule.close()
    schedule = open()
    expect(schedule.state).toBeNull()
  })

  it('starts once although the clock is set back or forward', () => {
    schedule.set(night())
    pass(4 * HOUR + MINUTE)
    vi.setSystemTime(EVENING + 3 * HOUR)
    pass(3 * HOUR)
    expect(asked).toEqual(['start'])

    schedule.set({ ...night(), startAt: Date.now() + HOUR })
    vi.setSystemTime(Date.now() - HOUR)
    pass(HOUR + MINUTE)
    expect(asked).toEqual(['start'])
    pass(HOUR)
    expect(asked).toEqual(['start', 'start'])
  })

  it('can be changed and cancelled, and refuses times that make no sense', () => {
    schedule.set(night())
    schedule.set({ ...night(), startAt: EVENING + HOUR })
    pass(2 * HOUR)
    expect(asked).toEqual(['start'])
    schedule.set(night())
    schedule.clear()
    pass(9 * HOUR)
    expect(asked).toEqual(['start'])
    expect(schedule.set({ ...night(), startAt: Date.now() })).toBe(false)
    const startAt = Date.now() + HOUR
    expect(schedule.set({ startAt, pauseAt: startAt, staysAwake: false })).toBe(false)
    expect(schedule.state).toBeNull()
  })

  it('keeps only the pause when the user starts the queue before the time', () => {
    schedule.set(night(EVENING + 9 * HOUR))
    schedule.startedByHand()
    isRunning = true
    pass(9 * HOUR + MINUTE)
    expect(asked).toEqual(['pause'])
  })
})
