import { mkdirSync, mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Database } from 'better-sqlite3'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { Backend } from '@shared/backend/backend'
import { KeptListStore } from '@shared/backend/database/kept-lists'
import { SettingsStore } from '@shared/backend/database/settings'
import type { Programs } from '@shared/backend/engines/programs'
import type { Notice } from '@shared/backend/app/notices'
import { QueueStore } from '@shared/backend/queue/queue-store'
import type { Sessions } from '@shared/backend/sign-in/sessions'
import { linkTo } from '@shared/facts/sites/video-link'
import { openDatabase } from '../../src/main/database/open-database'
import { fakeEngine, sampleText } from '../window/fake-engine'
import { testOptions } from './backend-options'

// The real backend and files. Only yt-dlp is replaced, and the user is signed in to YouTube.
const best = { kind: 'best' } as const
const GB = 1024 ** 3
const LINK = 'https://www.youtube.com/playlist?list=PLkites_0000001'
const FOLLOW = { every: 'day', at: '18:00' } as const
let root: string
let database: Database
let kept: KeptListStore
let backend: Backend
let told: Notice[]
let asked: number

function site(...ids: string[]): Programs {
  const engine = fakeEngine(join(root, 'engine'), {
    PLkites_0000001: { title: 'Kites', listOf: ids.length, firstIds: ids },
    members_001: { readError: sampleText('bot-check.txt'), needsSignIn: true },
  })
  return JSON.parse(engine) as Programs
}

beforeEach(async () => {
  root = mkdtempSync(join(tmpdir(), 'grabmux-followed-'))
  database = openDatabase(':memory:')
  kept = new KeptListStore(database)
  ;[told, asked] = [[], 0]
  const saveFolder = join(root, 'videos')
  mkdirSync(saveFolder)
  const session = {
    use: (work: (cookieFile: string) => unknown) => {
      asked++
      return work(join(root, 'cookies.txt'))
    },
  }
  const sessions = {
    of: () => session,
    saved: () => Promise.resolve(['youtube']),
    cleanUp: () => Promise.resolve(),
  }
  const programs = site('old_0000001')
  const updates = { lookForFix: () => Promise.resolve('none' as const) }
  backend = new Backend({
    ...testOptions,
    updates: updates as unknown as (typeof testOptions)['updates'],
    sessions: sessions as unknown as Sessions,
    programs: () => Promise.resolve(programs),
    settings: new SettingsStore(database, saveFolder),
    queue: new QueueStore(database),
    kept,
    logFolder: join(root, 'logs'),
    notify: (notice) => void told.push(notice as Notice),
    send: () => undefined,
  })
  kept.add({ link: LINK, title: 'Kites', quality: best }, [])
  await backend['kept:change']({
    id: 1,
    quality: best,
    folder: 'Kites',
    follow: FOLLOW,
    collection: null,
  })
  await expect.poll(() => kept.follow(1)?.passed, { timeout: 90_000 }).toEqual(['old_0000001'])
})
afterEach(async () => {
  await backend.stopEverything()
  rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })
})

const items = async () => (await backend['queue:get']()).items
const files = () => readdirSync(join(root, 'videos', 'Kites'))
async function check() {
  await backend['kept:look']({ id: 1 })
  await expect
    .poll(async () => (await backend['queue:get']()).isRunning, { timeout: 90_000 })
    .toBe(false)
}

it('never uses the sign-in of the user for what it saves by itself', async () => {
  // What the user opens is read with it.
  await backend['video:details']({ text: linkTo('works_00001') })
  expect(asked).toBe(1)
  site('fresh_00001', 'members_001', 'old_0000001')
  await check()
  expect(asked).toBe(1)
  expect(files()).toHaveLength(1)
  const { items: rows, stop } = await backend['queue:get']()
  expect(rows.map(({ videoId, state }) => [videoId, state])).toEqual([
    ['fresh_00001', 'done'],
    ['members_001', 'waiting'],
  ])
  expect(stop?.failure).toMatchObject({ kind: 'bot-check' })
  expect(told).toHaveLength(1)
  // Nothing is asked again, also not by the next look.
  await backend['kept:look']({ id: 1 })
  expect(kept.follow(1)?.waits).toBe('bot-check')
})

it('leaves the rest to the user when a day has brought too much', async () => {
  const now = new Date()
  const today = [now.getFullYear(), now.getMonth() + 1, now.getDate()].join('-')
  kept.use(today, { videos: 0, bytes: 20 * GB })
  site('fresh_00001', 'fresh_00002', 'old_0000001')
  await check()
  expect((await items()).map(({ state }) => state)).toEqual(['waiting', 'waiting'])
  expect(told).toEqual([expect.objectContaining({ title: '2 new videos wait for you' })])
  expect(kept.follow(1)?.waits).toBe('day-limit')

  const [group] = (await backend['queue:get']()).groups
  await backend['queue:group']({ groupId: group!.id, action: 'start' })
  await expect
    .poll(async () => (await items()).map(({ state }) => state), { timeout: 90_000 })
    .toEqual(['done', 'done'])
  expect(files()).toHaveLength(2)
})

it('saves no more than 30 videos a day', async () => {
  const now = new Date()
  const today = [now.getFullYear(), now.getMonth() + 1, now.getDate()].join('-')
  kept.use(today, { videos: 29, bytes: 0 })
  site('fresh_00001', 'fresh_00002', 'old_0000001')
  await check()
  expect(await items()).toEqual([])
  expect(kept.follow(1)?.waits).toBe('day-limit')
  expect(new Date(kept.follow(1)!.nextAt).getHours()).toBe(18)
  // The next day has room again.
  kept.use('2000-1-1', { videos: 0, bytes: 0 })
  await check()
  expect(files()).toHaveLength(2)
})
