import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { SettingsStore } from '@shared/backend/database/settings'
import { plannedFacts } from '@shared/backend/live/planned-facts'
import { PlannedStreams, type Found } from '@shared/backend/live/planned-streams'
import type { KnownVideo } from '@shared/backend/video/readings'
import type { FailureKind } from '@shared/facts/problems/failures'
import { MAX_PLANNED, type PlannedFacts } from '@shared/facts/live/planned'
import { plannedTexts, startText } from '@shared/ui/live/planned-store'
import { openDatabase } from '../../../src/main/database/open-database'

const MINUTE = 60 * 1000
const HOUR = 60 * MINUTE
const MORNING = new Date(2026, 0, 10, 8).getTime()
const EVENING = MORNING + 12 * HOUR

let settings: SettingsStore
let streams: PlannedStreams
/** What YouTube says from now on. */
let found: Found
/** When it was asked, in minutes before or after the planned start. */
let looks: number[]
let done: string[]
let moments: string[]
let obstacle: string | undefined
const open = (isWoken = false) =>
  new PlannedStreams({
    settings,
    isWoken,
    obstacle: () => Promise.resolve(obstacle),
    read: () => {
      looks.push(Math.round((Date.now() - EVENING) / MINUTE))
      return Promise.resolve(found)
    },
    record: () => Promise.resolve(void done.push('record')),
    save: () => void done.push('save'),
    onChange: () => undefined,
    notify: ({ title, moment }) => {
      done.push(title)
      moments.push(moment)
    },
  })
const stream = (change: Partial<PlannedFacts> = {}): PlannedFacts => ({
  ...{ videoId: 'kites_00001', title: 'Red kites', startsAt: EVENING, isPremiere: false },
  ...change,
})
const video = { details: {} } as KnownVideo
const failed = (kind: FailureKind): Found => ({ status: 'failed', failure: { kind, log: null } })
/** The clock goes on, the timers run, and the answers arrive. */
const pass = (ms: number) => vi.advanceTimersByTimeAsync(ms)
const only = () => streams.items[0]

beforeEach(() => {
  vi.useFakeTimers({ now: MORNING })
  settings = new SettingsStore(openDatabase(':memory:'), 'C:\\Videos')
  found = { status: 'planned', startsAt: EVENING }
  looks = []
  done = []
  moments = []
  obstacle = undefined
  streams = open()
})
afterEach(() => {
  streams.close()
  vi.useRealTimers()
})

describe('a stream that starts on time', () => {
  it('is recorded at its start, and YouTube is asked only twice', async () => {
    streams.add(stream())
    await pass(10 * HOUR)
    expect(looks).toEqual([])
    await pass(HOUR + MINUTE)
    expect(looks).toEqual([-60])
    found = { status: 'live', video }
    await pass(HOUR)
    expect(looks).toEqual([-60, 0])
    expect(done).toEqual(['record', 'Recording a stream'])
    expect(moments).toEqual(['A recording begins'])
    expect(streams.items).toEqual([])
    expect(streams.nextLook).toBeUndefined()
  })
})

describe('a stream that starts late', () => {
  it('is looked for with longer and longer pauses', async () => {
    streams.add(stream())
    await pass(12 * HOUR + 4 * MINUTE + 30_000)
    expect(looks).toEqual([-60, 0, 1, 2, 3, 4])
    expect(only()).toMatchObject({ phase: 'late' })
    await pass(26 * MINUTE)
    expect(looks.length).toBeLessThan(18)
    found = { status: 'live', video }
    await pass(5 * MINUTE)
    expect(done).toContain('record')
  })

  it('is given up after three hours', async () => {
    streams.add(stream())
    await pass(15 * HOUR + 20 * MINUTE)
    expect(only()).toMatchObject({ phase: 'over', end: 'not-started' })
    expect(looks.length).toBeLessThan(45)
    const { length } = looks
    await pass(5 * HOUR)
    expect(looks).toHaveLength(length)
    expect(done).toEqual(['A stream was not recorded'])
    expect(moments).toEqual(['A planned stream was not recorded'])
  })

  it('shows the new time when the start was moved', async () => {
    streams.add(stream())
    found = { status: 'planned', startsAt: EVENING + 24 * HOUR }
    await pass(11 * HOUR + MINUTE)
    expect(only()).toMatchObject({ phase: 'waiting', startsAt: EVENING + 24 * HOUR })
    await pass(22 * HOUR)
    expect(looks).toEqual([-60])
    expect(streams.nextLook).toBe(EVENING + 23 * HOUR)
  })
})

describe('a stream that does not come', () => {
  it.each(['private', 'removed', 'bot-check'] as const)('ends at once with %s', async (kind) => {
    streams.add(stream())
    found = failed(kind)
    await pass(24 * HOUR)
    expect(looks).toEqual([-60])
    expect(only()).toMatchObject({ phase: 'over', end: 'failed' })
    expect(only()?.message).toBeTruthy()
    expect(streams.needsDevice).toBe(false)
  })

  it('is waited for while there is no connection', async () => {
    streams.add(stream())
    found = failed('network')
    await pass(12 * HOUR + 2 * MINUTE)
    expect(only()).toMatchObject({ phase: 'late' })
    expect(plannedTexts(only()!).next).toMatch(/\. Grabmux looks for it every few minutes\.$/)
    found = { status: 'live', video }
    await pass(2 * MINUTE)
    expect(done).toContain('record')
  })

  it('has ended already', async () => {
    streams.add(stream())
    found = { status: 'finished', video }
    await pass(12 * HOUR)
    expect(only()).toMatchObject({ phase: 'over', end: 'ended' })
    expect(done).toEqual(['A stream was not recorded'])
  })

  it('is not looked for after the user has cancelled it', async () => {
    streams.add(stream())
    streams.remove('kites_00001')
    await pass(24 * HOUR)
    expect(looks).toEqual([])
  })

  it('is not recorded when the user cancels it during a look', async () => {
    found = { status: 'live', video }
    streams.add(stream({ startsAt: MORNING }))
    streams.look()
    streams.remove('kites_00001')
    await pass(HOUR)
    expect(done).toEqual([])
  })
})

describe('a premiere', () => {
  it('is saved when it is published, and not while it runs', async () => {
    streams.add(stream({ isPremiere: true }))
    await pass(11 * HOUR + MINUTE)
    found = { status: 'live', video }
    await pass(HOUR + 30 * MINUTE)
    expect(looks).toEqual([-60, 10, 20, 30])
    expect(done).toEqual([])
    found = { status: 'finished', video }
    await pass(10 * MINUTE)
    expect(done).toEqual(['save'])
    expect(streams.items).toEqual([])
  })
})

describe('Grabmux and the device', () => {
  it('asks nobody while something is in the way', async () => {
    obstacle = 'Another stream is being recorded.'
    streams.add(stream())
    await pass(12 * HOUR + 10 * MINUTE)
    expect(looks).toEqual([])
    expect(only()).toMatchObject({ phase: 'late', message: obstacle })
  })

  it('keeps the PC awake for the last hours only', async () => {
    streams.add(stream({ startsAt: EVENING + 48 * HOUR }))
    expect(streams.needsDevice).toBe(false)
    await pass(48 * HOUR)
    expect(streams.needsDevice).toBe(true)
  })

  it('says that it missed the start while it was closed', async () => {
    streams.add(stream())
    streams.close()
    vi.setSystemTime(EVENING + HOUR)
    streams = open()
    expect(only()).toMatchObject({ phase: 'over', end: 'missed' })
    await pass(HOUR)
    expect(looks).toEqual([])
    expect(plannedTexts(only()!).next).toContain('Grabmux was closed')
  })

  it('tells once when the PC slept through the start', async () => {
    streams.add(stream())
    vi.setSystemTime(EVENING + HOUR)
    await pass(HOUR)
    expect(only()).toMatchObject({ phase: 'over', end: 'missed' })
    expect(moments).toEqual(['A planned stream was not recorded'])
  })

  it('goes on after a short break, and with a premiere after any', async () => {
    streams.add(stream())
    streams.add(stream({ videoId: 'kites_00002', isPremiere: true }))
    streams.close()
    vi.setSystemTime(EVENING + 5 * MINUTE)
    streams = open()
    await pass(MINUTE)
    expect(looks).toEqual([5])
    streams.close()
    vi.setSystemTime(EVENING + 5 * HOUR)
    streams = open()
    expect(streams.items.map(({ phase }) => phase)).toEqual(['over', 'waiting'])
    await pass(MINUTE)
    expect(looks).toEqual([5, 300])
  })

  it('looks at once when Android has opened it for a later look', async () => {
    streams.add(stream())
    streams.close()
    vi.setSystemTime(EVENING + 2 * HOUR)
    streams = open(true)
    found = { status: 'live', video }
    streams.look()
    expect(streams.needsDevice).toBe(true)
    await pass(0)
    expect(done).toContain('record')
  })

  it('waits for a few only, and once for each', () => {
    for (let one = 0; one < MAX_PLANNED; one++) {
      expect(streams.add(stream({ videoId: `kites_${one}` }))).toBe(true)
    }
    expect(streams.add(stream({ videoId: 'one-more' }))).toBe(false)
    expect(streams.add(stream({ videoId: 'kites_3', title: 'Again' }))).toBe(true)
    expect(streams.items).toHaveLength(MAX_PLANNED)
  })
})

describe('what YouTube says about the start', () => {
  const json = { id: 'kites_00001', title: 'Red kites', release_timestamp: EVENING / 1000 }
  it('tells a premiere from a stream', () => {
    const premiere = 'WARNING: [youtube] kites_00001: Premieres in 12 hours'
    expect(plannedFacts(JSON.stringify(json), premiere)).toEqual(stream({ isPremiere: true }))
    const live = 'WARNING: [youtube] kites_00001: This live event will begin in 12 hours.'
    expect(plannedFacts(JSON.stringify(json), live)).toEqual(stream())
    expect(plannedFacts(JSON.stringify({ ...json, release_timestamp: null }), live)).toBeUndefined()
  })

  it('is said in the time of the user', () => {
    const time = new Date(EVENING).toLocaleTimeString([], { timeStyle: 'short' })
    expect(startText(stream(), MORNING)).toBe(`It starts today at ${time}.`)
    expect(startText(stream({ isPremiere: true }), MORNING)).toBe(
      `Its premiere is today at ${time}.`,
    )
    expect(startText(stream(), EVENING + HOUR)).toBe(`It was planned for today at ${time}.`)
  })
})
