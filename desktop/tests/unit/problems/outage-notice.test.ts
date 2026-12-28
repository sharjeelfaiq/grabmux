import { expect, it, vi } from 'vitest'
import { NOTICE_ADDRESS, OutageNotice } from '@shared/backend/problems/outage-notice'
import type { Fetch } from '@shared/backend/engines/releases'
import { SettingsStore } from '@shared/backend/database/settings'
import { openDatabase } from '../../../src/main/database/open-database'

const none = { windows: null, android: null, engine: null }
const notice = {
  id: '2026-12-25-youtube',
  site: 'YouTube',
  fails: 'Many videos cannot be read.',
  since: '2026-12-25',
  until: '2027-01-08',
  fixedIn: none,
  failures: ['extraction'],
}
const file = (change: object = {}) =>
  JSON.stringify({ version: 1, notice: { ...notice, ...change } })
const answer = (text: string, status = 200) =>
  vi.fn<Fetch>(() => Promise.resolve(new Response(text, { status })))

function open(fetch: Fetch, database = openDatabase(':memory:')) {
  const clock = { now: new Date('2026-12-26T10:00:00Z') }
  const engine = vi.fn(() => Promise.resolve('2026.12.12'))
  const outage = new OutageNotice({
    system: 'windows',
    fetch,
    database,
    version: '1.5.0',
    engine,
    now: () => clock.now,
  })
  const later = (minutes: number) => (clock.now = new Date(clock.now.getTime() + minutes * 60_000))
  return { outage, clock, engine, database, later }
}

it('shows a new notice, and asks one fixed address without anything about the user', async () => {
  const fetch = answer(file())
  const { outage, engine } = open(fetch)
  expect(await outage.get()).toMatchObject({ fails: notice.fails, fix: null, isClosed: false })
  const [address, init] = fetch.mock.calls[0]!
  expect(address).toBe(NOTICE_ADDRESS)
  expect(init).toMatchObject({ headers: { 'User-Agent': 'Grabmux' }, credentials: 'omit' })
  expect(Object.keys(init!).sort()).toEqual(['credentials', 'headers', 'redirect', 'signal'])
  // The programs are checked at the first use, which takes a moment.
  expect(engine).not.toHaveBeenCalled()
})

it('asks again only after some minutes, and then sees that the notice was removed', async () => {
  const fetch = answer(file())
  const { outage, later } = open(fetch)
  await Promise.all([outage.get(), outage.get()])
  later(4)
  await outage.get()
  expect(fetch).toHaveBeenCalledTimes(1)
  later(2)
  fetch.mockResolvedValue(new Response('{ "version": 1, "notice": null }'))
  expect(await outage.get()).toBeNull()
})

it('ends by itself after its last day', async () => {
  const { outage, clock } = open(answer(file()))
  clock.now = new Date('2027-01-09T00:00:00Z')
  expect(await outage.get()).toBeNull()
})

it.each([
  [{ windows: '1.5.1' }, { name: 'app', version: '1.5.1' }],
  [{ engine: '2026.12.30' }, { name: 'engine', version: '2026.12.30' }],
  [
    { engine: '2026.12.30', windows: '1.5.1' },
    { name: 'engine', version: '2026.12.30' },
  ],
  // A fix for the other app says nothing about this one.
  [{ android: '1.0.1' }, null],
])('names the fix in %j', async (fixedIn, fix) => {
  const { outage } = open(answer(file({ fixedIn: { ...none, ...fixedIn } })))
  expect(await outage.get()).toMatchObject({ fix })
})

it.each([{ windows: '1.5.0' }, { windows: '1.4.9' }, { engine: '2026.12.12' }])(
  'ends once the fix is installed: %j',
  async (fixedIn) => {
    const { outage } = open(answer(file({ fixedIn: { ...none, ...fixedIn } })))
    expect(await outage.get()).toBeNull()
  },
)

it('is silent when the file is damaged or missing', async () => {
  expect(await open(answer('{ "version": 1, "noti')).outage.get()).toBeNull()
  expect(await open(answer('404: Not Found', 404)).outage.get()).toBeNull()
})

it('is silent without internet, and asks again the next time', async () => {
  const fetch = vi.fn<Fetch>(() => Promise.reject(new Error('offline')))
  const { outage, later } = open(fetch)
  expect(await outage.get()).toBeNull()
  fetch.mockResolvedValueOnce(new Response(file()))
  expect(await outage.get()).not.toBeNull()
  // A connection that breaks later does not take it away.
  later(10)
  expect(await outage.get()).not.toBeNull()
})

it('remembers what was closed, also after a restart, and shows the next one', async () => {
  const first = open(answer(file()))
  await first.outage.get()
  first.outage.close(notice.id)
  expect(await first.outage.get()).toMatchObject({ isClosed: true })
  const { database } = first
  expect(await open(answer(file()), database).outage.get()).toMatchObject({ isClosed: true })
  const next = answer(file({ id: 'another' }))
  expect(await open(next, database).outage.get()).toMatchObject({ isClosed: false })
  // The settings beside it are not touched by it.
  expect(new SettingsStore(database, 'D:\\').get()).not.toHaveProperty('closedOutage')
})
