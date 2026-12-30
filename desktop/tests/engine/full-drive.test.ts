import { mkdirSync, mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Database } from 'better-sqlite3'
import { afterEach, beforeEach, expect, it } from 'vitest'
import type { DownloadEvent, QueueState } from '@shared/api'
import { Backend } from '@shared/backend/backend'
import { HistoryStore } from '@shared/backend/database/history'
import { SettingsStore } from '@shared/backend/database/settings'
import { UnfinishedStore } from '@shared/backend/database/unfinished'
import type { Programs } from '@shared/backend/engines/programs'
import { QueueStore } from '@shared/backend/queue/queue-store'
import { linkTo } from '@shared/facts/sites/video-link'
import { openDatabase } from '../../src/main/database/open-database'
import { fakeEngine } from '../window/fake-engine'
import { testOptions } from './backend-options'

// The real backend and files. The database answers as SQLite does on a full drive.
let root: string
let folder: string
let database: Database
let backend: Backend
let events: DownloadEvent[]
let queue: QueueState | undefined

beforeEach(async () => {
  root = mkdtempSync(join(tmpdir(), 'grabmux-full-'))
  folder = join(root, 'videos')
  mkdirSync(folder)
  database = openDatabase(':memory:')
  events = []
  const programs = JSON.parse(
    fakeEngine(join(root, 'engine'), {
      works_00001: { title: 'First' },
      works_00002: { title: 'Second' },
    }),
  ) as Programs
  backend = new Backend({
    ...testOptions,
    programs: () => Promise.resolve(programs),
    settings: new SettingsStore(database, folder),
    queue: new QueueStore(database),
    history: new HistoryStore(database),
    unfinished: new UnfinishedStore(database),
    logFolder: join(root, 'logs'),
    queuePauseMs: 0,
    send: (event) => events.push(event),
    sendQueue: (state) => (queue = state),
  })
  await backend['queue:add-links']({ links: ['works_00001', 'works_00002'].map(linkTo) })
})
afterEach(async () => {
  setFull(false)
  await backend.stopEverything()
  rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })
})

function setFull(
  isFull: boolean,
  tables = ['downloads', 'settings', 'queue_items', 'failed_downloads', 'unfinished_downloads'],
) {
  for (const table of tables) {
    for (const action of ['INSERT', 'UPDATE']) {
      const name = `full_${table}_${action}`
      database.exec(`DROP TRIGGER IF EXISTS ${name}`)
      if (!isFull) continue
      database.exec(
        `CREATE TRIGGER ${name} BEFORE ${action} ON ${table}
         BEGIN SELECT RAISE(FAIL, 'database or disk is full'); END`,
      )
    }
  }
}
const videos = () => readdirSync(folder).filter((name) => /\.(mkv|mp4)$/.test(name))
const titles = async () => (await backend['history:get']()).map(({ title }) => title)

it('says that a video is saved but not listed, and lists it once there is room', async () => {
  setFull(true, ['downloads'])
  await backend['queue:start']()
  await expect.poll(() => videos().length, { timeout: 90_000 }).toBe(1)
  await expect
    .poll(() => events.find(({ type }) => type === 'finished'))
    .toMatchObject({
      notes: ['not-listed-full'],
    })
  expect(await titles()).toEqual([])
  setFull(false)
  await expect.poll(() => backend.isDownloading, { timeout: 90_000 }).toBe(false)
  expect(videos()).toHaveLength(2)
  expect((await titles()).toSorted()).toEqual(['First', 'Second'])
})

it('goes on working when nothing at all can be written', async () => {
  await backend['queue:start']()
  // Starting the programs takes a slow PC longer than the usual wait.
  await expect
    .poll(() => events.some(({ type }) => type === 'progress'), { timeout: 90_000 })
    .toBe(true)
  setFull(true)
  await expect.poll(() => backend.isDownloading, { timeout: 90_000 }).toBe(false)
  expect(videos()).toHaveLength(1)
  expect(queue).toMatchObject({ isRunning: false, stop: { failure: { kind: 'disk-full' } } })

  setFull(false)
  await backend['queue:start']()
  await expect.poll(() => videos().length, { timeout: 90_000 }).toBe(2)
  await expect.poll(() => backend.isDownloading).toBe(false)
  // Neither of them is saved twice.
  expect(videos()).toHaveLength(2)
  expect((await titles()).toSorted()).toEqual(['First', 'Second'])
  expect(queue?.items.map(({ state }) => state)).toEqual(['done', 'done'])
})
