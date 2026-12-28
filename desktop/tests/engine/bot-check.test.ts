import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Database } from 'better-sqlite3'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { Backend } from '@shared/backend/backend'
import { SettingsStore } from '@shared/backend/database/settings'
import type { Programs } from '@shared/backend/engines/programs'
import { QueueStore } from '@shared/backend/queue/queue-store'
import { linkTo } from '@shared/facts/sites/video-link'
import { openDatabase } from '../../src/main/database/open-database'
import { fakeEngine, sampleText } from '../window/fake-engine'
import { testOptions } from './backend-options'

// The real backend and files. Only yt-dlp is replaced, and it writes down what it was asked.
const best = { kind: 'best' } as const
const LIST = 'PLkites_0000001'
let root: string
let database: Database
let backend: Backend
let isThere: boolean
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'grabmux-bot-check-'))
  database = openDatabase(':memory:')
  isThere = false
  backend = start()
})
afterEach(async () => {
  await backend.stopEverything()
  rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })
})

const setUp = (videos: Parameters<typeof fakeEngine>[1]) =>
  fakeEngine(join(root, 'engine'), {
    [LIST]: { title: 'Kites', listOf: 2 },
    blocked_001: { readError: sampleText('bot-check.txt') },
    offline_001: { download: { error: 'ERROR: [Errno 11001] getaddrinfo failed' } },
    expired_001: { download: { error: 'ERROR: unable to download video data: HTTP Error 403' } },
    hangs_00001: { download: 'hang' },
    ...videos,
  })

/** Like an app that is opened with what an earlier one has left. */
function start(): Backend {
  const programs = JSON.parse(setUp({})) as Programs
  const saveFolder = join(root, 'videos')
  mkdirSync(saveFolder, { recursive: true })
  const updates = { lookForFix: () => Promise.resolve('none' as const) }
  return new Backend({
    ...testOptions,
    updates: updates as unknown as (typeof testOptions)['updates'],
    programs: () => Promise.resolve(programs),
    settings: new SettingsStore(database, saveFolder),
    queue: new QueueStore(database),
    logFolder: join(root, 'logs'),
    queuePauseMs: 0,
    connection: Object.assign(Object.create(testOptions.connection), {
      isThere: () => Promise.resolve(isThere),
    }) as typeof testOptions.connection,
    send: () => undefined,
  })
}
const calls = () => {
  const file = join(root, 'engine', 'calls.txt')
  return existsSync(file) ? readFileSync(file, 'utf8').trim().split('\n') : []
}
const read = (id: string) => backend['video:details']({ text: linkTo(id) })
const queue = () => backend['queue:get']()
const states = async () => (await queue()).items.map(({ state }) => state)
const run = async () => {
  await backend['queue:start']()
  await expect.poll(async () => (await queue()).isRunning, { timeout: 90_000 }).toBe(false)
}
const warning = { kind: 'bot-check', signIn: 'none', askedAt: expect.any(Number) as number }

it('asks YouTube nothing more after the bot check, until the user wants to try it', async () => {
  const first = await read('blocked_001')
  expect(first).toMatchObject({ status: 'failed', failure: { kind: 'bot-check', signIn: 'none' } })
  expect(first).not.toHaveProperty('failure.askedAt')
  const asked = ['read blocked_001']
  expect(calls()).toEqual(asked)

  const isSilent = async () => {
    expect(await read('works_00001')).toMatchObject({ status: 'failed', failure: warning })
    const link = `https://www.youtube.com/playlist?list=${LIST}`
    const list = await backend['list:open']({ link })
    // Lists are read as a guest, so a sign-in is not offered for them.
    expect(list).toMatchObject({ failure: { ...warning, signIn: undefined } })
    const one = await backend['list:read-video']({ id: 'works_00001' })
    expect(one).toMatchObject({ stop: warning })
    expect(await backend['list:tabs']({ link: 'https://www.youtube.com/@kites' })).toEqual([])
    await run()
    expect((await queue()).stop).toMatchObject({ failure: warning })
    expect(await states()).toEqual(['waiting'])
    expect(calls()).toEqual(asked)
  }
  await backend['queue:add-links']({ links: [linkTo('works_00002')] })
  await isSilent()
  await backend.stopEverything()
  backend = start()
  await isSilent()

  await backend['bot-check:forget']({ site: 'youtube' })
  await run()
  expect(await states()).toEqual(['done'])
  expect(calls()).toEqual([...asked, 'read works_00002'])
  expect(await read('works_00001')).toMatchObject({ status: 'ok' })
})

it('warns again when the check comes back, but not after a day', async () => {
  await read('blocked_001')
  await backend['bot-check:forget']({ site: 'youtube' })
  await read('blocked_001')
  expect(await read('works_00001')).toMatchObject({ status: 'failed', failure: warning })
  const settings = new SettingsStore(database, root)
  settings.botChecks = { youtube: { at: Date.now() - 25 * 60 * 60 * 1000 } }
  expect(await read('works_00001')).toMatchObject({ status: 'ok' })
  // It answered, so nothing is left of the check.
  expect(settings.botChecks).toEqual({})
})

it('keeps what was read when the connection ends a queued download', async () => {
  await backend['queue:add-links']({ links: [linkTo('offline_001')] })
  await backend['queue:start']()
  await expect
    .poll(async () => (await queue()).hold?.message, { timeout: 90_000 })
    .toMatch(/connection was lost/)
  // The internet is there again, but this video is not.
  isThere = true
  await backend['queue:start']()
  await expect
    .poll(async () => (await queue()).items[0], { timeout: 90_000 })
    .toMatchObject({ failure: 'server' })
  expect(calls()).toEqual(['read offline_001'])
})

it('reads a video again when YouTube refused its addresses', async () => {
  expect(await read('expired_001')).toMatchObject({ status: 'ok' })
  await backend['queue:add']({ videoId: 'expired_001', quality: best })
  await run()
  const [item] = (await queue()).items
  expect(item).toMatchObject({ state: 'failed', failure: 'refused' })
  expect(calls()).toHaveLength(1)
  await backend['queue:retry']({ id: item!.id })
  await expect.poll(() => calls().length, { timeout: 90_000 }).toBe(2)
})

it('uses what the page has read for a link that is saved at once', async () => {
  await read('works_00001')
  await backend['queue:save-link']({ link: linkTo('works_00001') })
  await expect.poll(states, { timeout: 90_000 }).toEqual(['done'])
  expect(calls()).toEqual(['read works_00001'])
})

it('goes on with a stopped download without reading the video again', async () => {
  await backend['queue:add-links']({ links: [linkTo('hangs_00001')] })
  await backend['queue:start']()
  await expect.poll(async () => (await queue()).items[0]?.jobId, { timeout: 90_000 }).toBeTruthy()
  const [item] = (await queue()).items
  await backend['queue:cancel']({ id: item!.id, keepPartialFiles: true })
  const text = linkTo('hangs_00001')
  expect(await backend['video:details']({ text, goesOn: true })).toMatchObject({ status: 'ok' })
  expect(calls()).toEqual(['read hangs_00001'])
  // Without that, the user wants to know what there is now.
  await read('hangs_00001')
  expect(calls()).toHaveLength(2)
})
