import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { HistoryStore } from '@shared/backend/database/history'
import { SettingsStore } from '@shared/backend/database/settings'
import type { Fetch } from '@shared/backend/engines/releases'
import { createUsage } from '@shared/backend/usage/create-usage'
import { USAGE_ADDRESS } from '@shared/backend/usage/send-step'
import { stepSchema, type Step } from '@shared/facts/usage/steps'
import { openDatabase } from '../../../src/main/database/open-database'

const best = { kind: 'best' } as const
const paste: Step = { step: 'link', value: 'paste' }
const ok = () => vi.fn<Fetch>(() => Promise.resolve(new Response('{"status":"Ok"}')))

let database: ReturnType<typeof openDatabase>
let history: HistoryStore
let settings: SettingsStore
beforeEach(() => {
  database = openDatabase(':memory:')
  history = new HistoryStore(database)
  settings = new SettingsStore(database, 'C:\\Videos')
})
afterEach(() => void vi.useRealTimers())

const save = (count: number) => {
  for (let i = 0; i < count; i++) {
    history.add({ id: `works_${i}`, title: `Kites ${i}`, durationSeconds: 60 }, best, `C:\\${i}`)
  }
}
/** A new start of Grabmux with the same database. */
function start(fetch: Fetch = ok(), now = () => new Date()) {
  return createUsage({
    ...{ fetch, database, history, settings, now },
    ...{ version: '1.7.0', isRelease: true, key: 'made-up-key' },
  })!
}
function startWithYes(fetch: Fetch = ok(), now?: () => Date) {
  const usage = start(fetch, now)
  usage.answer(true)
  return usage
}
const settle = () => new Promise((resolve) => setTimeout(resolve, 20))

interface Body {
  api_key: string
  event: string
  distinct_id: string
  properties: Record<string, unknown>
}
const bodies = (fetch: ReturnType<typeof ok>) =>
  fetch.mock.calls.map(([, init]) => JSON.parse(init?.body as string) as Body)
const events = (fetch: ReturnType<typeof ok>) => bodies(fetch).map(({ event }) => event)
const row = () =>
  database.prepare("SELECT value FROM settings WHERE key = 'usage'").pluck().get() as
    string | undefined

it('is not there without a key, in development and in test copies', () => {
  const parts = { fetch: ok(), database, history, settings, version: '1.7.0' }
  expect(createUsage({ ...parts, isRelease: true })).toBeUndefined()
  expect(createUsage({ ...parts, isRelease: true, key: '' })).toBeUndefined()
  expect(createUsage({ ...parts, isRelease: false, key: 'made-up-key' })).toBeUndefined()
  const test = { key: 'made-up-key', address: 'https://127.0.0.1.example.com/' }
  expect(createUsage({ ...parts, isRelease: false, test })).toBeUndefined()
  expect(row()).toBeUndefined()
})

it('asks after the third saved video, and not before', () => {
  const usage = start()
  save(2)
  expect(usage.state()).toEqual({ isOn: false, asks: false, sent: [] })
  save(1)
  expect(usage.state().asks).toBe(true)
})

it('sends exactly this after a yes', async () => {
  const fetch = ok()
  const usage = startWithYes(fetch)
  usage.note(paste)
  await settle()
  const [[address, init]] = fetch.mock.calls as [Parameters<Fetch>]
  expect(address).toBe(USAGE_ADDRESS)
  expect(Object.keys(init!).sort()).toEqual(
    ['body', 'credentials', 'headers', 'method', 'redirect', 'signal'].sort(),
  )
  expect(init).toMatchObject({
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'User-Agent': 'Grabmux',
      'Accept-Language': 'en',
    },
    credentials: 'omit',
  })
  expect(bodies(fetch)).toEqual([
    {
      api_key: 'made-up-key',
      event: 'link paste',
      distinct_id: expect.stringMatching(/^[0-9a-f-]{36}$/),
      properties: {
        system: 'Windows',
        version: '1.7.0',
        week: 'first',
        $process_person_profile: false,
        $geoip_disable: true,
        $ip: '0.0.0.0',
      },
    },
  ])
  // What can be looked at is the same.
  const number = bodies(fetch)[0]!.distinct_id
  expect(usage.state().sent).toEqual([
    { step: paste, system: 'Windows', version: '1.7.0', week: 'first', number },
  ])
})

it('sends nothing without an answer and after a no, and never what came before the yes', async () => {
  save(3)
  const fetch = ok()
  const usage = start(fetch)
  usage.note(paste)
  usage.asked()
  usage.note(paste)
  usage.answer(false)
  usage.note(paste)
  usage.heard('search:start', { words: 'Kites' })
  await settle()
  expect(fetch).not.toHaveBeenCalled()
  usage.answer(true)
  await settle()
  expect(fetch).not.toHaveBeenCalled()
})

it('asks once: never again after a no or after nobody answered', () => {
  save(3)
  const first = start()
  first.asked()
  // It stays on the page until Grabmux is closed.
  expect(first.state().asks).toBe(true)
  const second = start()
  expect(second.state()).toMatchObject({ asks: false, isOn: false })
  second.answer(false)
  expect(start().state()).toMatchObject({ asks: false, isOn: false })
  second.answer(true)
  expect(start().state()).toMatchObject({ asks: false, isOn: true })
})

it('asks anew after a yes to an older question, and sends nothing before that', async () => {
  save(3)
  const write = (isYes: boolean) =>
    database
      .prepare("INSERT OR REPLACE INTO settings VALUES ('usage', ?)")
      .run(JSON.stringify({ since: 0, asked: 0, answer: { isYes, day: '2026-1-2', question: 0 } }))
  write(true)
  const fetch = ok()
  const usage = start(fetch)
  usage.note(paste)
  await settle()
  expect(fetch).not.toHaveBeenCalled()
  expect(usage.state()).toMatchObject({ asks: true, isOn: false })
  // A no stays a no.
  write(false)
  expect(start().state().asks).toBe(false)
})

it('takes what it cannot read for no yes', async () => {
  database.prepare("INSERT INTO settings VALUES ('usage', ?)").run('{"answer":{"isYes":true}}')
  const fetch = ok()
  start(fetch).note(paste)
  await settle()
  expect(fetch).not.toHaveBeenCalled()
})

it('stops at once when it is switched off in the middle', async () => {
  let stopped = false
  const fetch = vi.fn<Fetch>(
    (_address, init) =>
      new Promise((_resolve, reject) =>
        init!.signal!.addEventListener('abort', () => {
          stopped = true
          reject(new Error('Aborted'))
        }),
      ),
  )
  const usage = startWithYes(fetch)
  usage.note(paste)
  usage.note({ step: 'choices' })
  usage.note({ step: 'download', value: 'video' })
  await settle()
  usage.answer(false)
  expect(stopped).toBe(true)
  await settle()
  usage.answer(true)
  await settle()
  expect(fetch).toHaveBeenCalledTimes(1)
  // Later steps have another number.
  usage.note({ step: 'choices' })
  await settle()
  const [before, after] = bodies(fetch)
  expect(after!.event).toBe('choices')
  expect(after!.distinct_id).not.toBe(before!.distinct_id)
})

it('throws a step away without internet or behind a blocker, and goes on with the next one', async () => {
  const fetch = vi.fn<Fetch>(() => Promise.reject(new TypeError('fetch failed')))
  const usage = startWithYes(fetch)
  usage.note(paste)
  await settle()
  expect(fetch).toHaveBeenCalledTimes(1)
  expect(usage.state().sent).toEqual([])
  fetch.mockImplementation(() => Promise.resolve(new Response('Blocked', { status: 403 })))
  usage.note({ step: 'choices' })
  await settle()
  expect(events(fetch)).toEqual(['link paste', 'choices'])
})

it('gives up on a server that never answers, and keeps only a few steps meanwhile', async () => {
  vi.useFakeTimers()
  const fetch = vi.fn<Fetch>(
    (_address, init) =>
      new Promise((_resolve, reject) =>
        init!.signal!.addEventListener('abort', () => reject(new Error('Aborted'))),
      ),
  )
  const usage = startWithYes(fetch)
  for (let i = 0; i < 100; i++) usage.note(paste)
  await vi.advanceTimersByTimeAsync(9_000)
  expect(fetch).toHaveBeenCalledTimes(1)
  await vi.advanceTimersByTimeAsync(1_000_000)
  expect(fetch).toHaveBeenCalledTimes(21)
})

it('sends nothing while downloads wait for a connection that costs no data', async () => {
  const fetch = ok()
  const usage = startWithYes(fetch)
  let mayDownload = false
  usage.watch({ mayDownload: () => mayDownload })
  usage.note(paste)
  await settle()
  expect(fetch).not.toHaveBeenCalled()
  mayDownload = true
  usage.note({ step: 'choices' })
  await settle()
  expect(events(fetch)).toEqual(['choices'])
})

it('has a new number at each start and after a day, and writes it nowhere', async () => {
  const fetch = ok()
  let time = Date.UTC(2027, 0, 2)
  const now = () => new Date(time)
  const first = startWithYes(fetch, now)
  first.note(paste)
  first.note({ step: 'choices' })
  await settle()
  time += 25 * 3_600_000
  first.note(paste)
  await settle()
  start(fetch, now).note(paste)
  await settle()
  const numbers = bodies(fetch).map(({ distinct_id }) => distinct_id)
  expect(numbers[0]).toBe(numbers[1])
  expect(new Set(numbers).size).toBe(3)
  const all = JSON.stringify(database.prepare('SELECT * FROM settings').all())
  for (const number of numbers) expect(all).not.toContain(number)
  expect(JSON.parse(row()!)).toEqual({
    since: Date.UTC(2027, 0, 2),
    asked: 1,
    answer: { isYes: true, day: expect.stringMatching(/^2027-1-[12]$/), question: 1 },
  })
})

it('knows who was here before, after an update from an older version', async () => {
  save(3)
  const fetch = ok()
  const now = () => new Date(Date.now() + 8 * 24 * 3_600_000)
  const usage = start(fetch, now)
  expect(usage.state()).toMatchObject({ asks: true, isOn: false })
  usage.answer(true)
  usage.note(paste)
  await settle()
  expect(bodies(fetch)[0]!.properties['week']).toBe('later')
})

it('tells each function once in a start', async () => {
  const fetch = ok()
  const usage = startWithYes(fetch)
  for (const words of ['Kites', 'Boats']) usage.heard('search:start', { words })
  await settle()
  expect(events(fetch)).toEqual(['function search'])
})

it('does not take the answer along to another device', () => {
  startWithYes()
  expect(JSON.stringify(settings.get())).not.toContain('usage')
  // Nor does Settings lose it.
  settings.set({ theme: 'dark' })
  expect(start().state().isOn).toBe(true)
})

const link = 'https://www.youtube.com/watch?v=works_10000'
const named = { title: 'Kites', channel: 'Eva', name: 'Kites', words: 'Kites', text: 'Kites' }
const secret = { ...named, link, url: link, videoId: 'works_10000', file: 'C:\\Kites.mp4' }

it('lets no link, title, name of a site or file, and no unknown step through', async () => {
  const fetch = ok()
  const usage = startWithYes(fetch)
  for (const value of Object.values(secret)) {
    for (const step of ['opened', 'link', 'choices', 'download', 'ended', 'used', 'function']) {
      usage.note({ step, value })
      usage.note({ step, value: 'paste', more: value })
    }
    usage.note({ step: value })
    usage.note(value)
  }
  usage.note({ step: 'opened', ...secret })
  await settle()
  expect(fetch).not.toHaveBeenCalled()
})

it('takes only the kind of step out of what the page asks for', async () => {
  const { requests } = await import('@shared/api')
  const fetch = ok()
  const usage = startWithYes(fetch)
  const wish = {
    ...secret,
    quality: { kind: 'audio', name: 'Kites', part: { from: 1, to: 2 }, sounds: ['Kites'] },
    subtitles: { languages: ['Kites'] },
    start: true,
    page: 'help',
    goesOn: true,
    change: secret,
  }
  for (const name of Object.keys(requests) as (keyof typeof requests)[]) {
    usage.heard(name, wish)
    usage.heard(name, link)
    await new Promise((resolve) => setImmediate(resolve))
  }
  await settle()
  const sent = bodies(fetch)
  expect(sent.length).toBeGreaterThan(20)
  for (const { event, properties } of sent) {
    const [step, value] = event.split(' ')
    expect(stepSchema.safeParse(value ? { step, value } : { step }).success, event).toBe(true)
    expect(Object.keys(properties)).toHaveLength(6)
  }
  const all = JSON.stringify(sent)
  for (const word of ['Kites', 'Eva', 'works_', 'youtube', 'http', 'C:']) {
    expect(all).not.toContain(word)
  }
})
