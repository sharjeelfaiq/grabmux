import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { Notice } from '@shared/backend/app/notices'
import { earlierBotCheck, forgetBotCheck } from '@shared/backend/sign-in/bot-checks'
import { SettingsStore } from '@shared/backend/database/settings'
import { Reminders, reminderTime } from '@shared/backend/queue/reminders'
import { openDatabase } from '../../../src/main/database/open-database'

const HOUR = 60 * 60 * 1000
const at = (hour: number, minute = 0, day = 10) => new Date(2026, 0, day, hour, minute).getTime()
const NOON = at(12, 20)
const wanted = { site: 'youtube', isWanted: true } as const

let settings: SettingsStore
let videos: string[]
let notices: Notice[]
let changes: number
let reminders: Reminders
const open = (remindsWhenClosed = false) =>
  new Reminders({
    remindsWhenClosed,
    settings,
    items: () => videos.map((videoId) => ({ videoId, state: 'waiting' })),
    onChange: () => changes++,
    notify: (notice) => notices.push(notice),
  })
const pass = (ms: number) => vi.advanceTimersByTime(ms)

beforeEach(() => {
  vi.useFakeTimers({ now: NOON })
  settings = new SettingsStore(openDatabase(':memory:'), 'C:\\Videos')
  settings.botChecks = { youtube: { at: NOON, signIn: 'none' } }
  videos = ['works_00001', 'tiktok:1']
  notices = []
  changes = 0
  reminders = open()
})
afterEach(() => {
  reminders.close()
  vi.useRealTimers()
})

it('waits four hours, and until the morning in place of the night', () => {
  expect(reminderTime(NOON)).toBe(at(16, 20))
  expect(reminderTime(at(17, 59))).toBe(at(21, 59))
  expect(reminderTime(at(18))).toBe(at(9, 0, 11))
  expect(reminderTime(at(23))).toBe(at(9, 0, 11))
  expect(reminderTime(at(3))).toBe(at(9))
  expect(reminderTime(at(5))).toBe(at(9))
})

it('tells the user once, names the site, and keeps the warning', () => {
  reminders.set(wanted)
  expect(changes).toBe(1)
  expect(reminders.list()).toEqual([{ site: 'youtube', at: at(16, 20), isDue: false }])
  pass(4 * HOUR - 60_000)
  expect(notices).toEqual([])
  pass(2 * 60_000)
  expect(notices).toEqual([expect.objectContaining({ page: 'queue', moment: 'A reminder is due' })])
  expect(notices[0]!.title).toBe('Your videos from YouTube are waiting')
  pass(48 * HOUR)
  expect(notices).toHaveLength(1)
  // It stays on the page until the user decides.
  expect(reminders.list()).toEqual([{ site: 'youtube', at: at(16, 20), isDue: true }])
  reminders.set({ ...wanted, isWanted: false })
  expect(reminders.list()).toEqual([])
})

it('looks at the clock only while a reminder waits', () => {
  expect(vi.getTimerCount()).toBe(0)
  reminders.set(wanted)
  expect(vi.getTimerCount()).toBe(1)
  pass(5 * HOUR)
  expect(vi.getTimerCount()).toBe(0)
  reminders.set(wanted)
  reminders.close()
  expect(vi.getTimerCount()).toBe(0)
})

it('can be put off, and is told again then', () => {
  reminders.set(wanted)
  pass(5 * HOUR)
  reminders.set(wanted)
  expect(reminders.list()).toEqual([{ site: 'youtube', at: at(21, 20), isDue: false }])
  pass(5 * HOUR)
  expect(notices).toHaveLength(2)
})

it.each([
  ['tells once after a restart what became due meanwhile', false, 1],
  ['leaves that to the system when it has told the user already', true, 0],
])('%s', (_name, remindsWhenClosed, times) => {
  reminders.set(wanted)
  reminders.close()
  vi.setSystemTime(at(20))
  for (let i = 0; i < 2; i++) {
    reminders = open(remindsWhenClosed)
    pass(HOUR)
    expect(reminders.list()).toEqual([{ site: 'youtube', at: at(16, 20), isDue: true }])
    expect(notices).toHaveLength(times)
    reminders.close()
  }
})

it('tells once after the PC was asleep', () => {
  reminders.set(wanted)
  vi.setSystemTime(at(20))
  pass(HOUR)
  expect(notices).toHaveLength(1)
})

it('ends when the site has answered, or no video of it waits any more', () => {
  reminders.set(wanted)
  expect(earlierBotCheck({ settings }, 'youtube')).toMatchObject({ askedAt: NOON })
  videos = ['tiktok:1']
  pass(5 * HOUR)
  expect([reminders.list(), notices]).toEqual([[], []])

  videos = ['works_00001']
  expect(reminders.list()).toHaveLength(1)
  const before = changes
  forgetBotCheck({ settings }, 'youtube')
  expect(changes).toBe(before + 1)
  expect(reminders.list()).toEqual([])
})
