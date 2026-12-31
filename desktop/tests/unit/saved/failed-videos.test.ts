import { existsSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { Database } from 'better-sqlite3'
import type { FailureKind } from '@shared/facts/problems/failures'
import { FailedStore } from '@shared/backend/database/failed'
import { HistoryStore } from '@shared/backend/database/history'
import { PictureStore } from '@shared/backend/database/pictures'
import { SettingsStore } from '@shared/backend/database/settings'
import { FailedVideos } from '@shared/backend/saved/failed-videos'
import { SavedVideos } from '@shared/backend/saved/saved-videos'
import { openDatabase } from '../../../src/main/database/open-database'

let logFolder: string
let database: Database
let failed: FailedVideos
let saved: SavedVideos
let settings: SettingsStore
const audio = { kind: 'audio' } as const

/** As after opening the app. */
function open() {
  const history = new HistoryStore(database)
  const pictures = new PictureStore(database, () => Promise.resolve(null))
  settings = new SettingsStore(database, logFolder)
  failed = new FailedVideos({
    failed: new FailedStore(database),
    logFolder,
    pictures,
    settings,
    programs: () => Promise.reject(new Error('Not used here')),
  })
  const unused = {
    openFile: () => Promise.resolve(''),
    showInFolder: () => undefined,
    deleteFile: () => Promise.resolve('missing' as const),
  }
  const texts = { tidy: () => undefined }
  const { signal } = new AbortController()
  saved = new SavedVideos({ history, pictures, ...unused }, failed, texts, signal)
  return { history, pictures }
}
beforeEach(() => {
  vi.useFakeTimers({ now: 1_000_000, toFake: ['Date'] })
  logFolder = mkdtempSync(join(tmpdir(), 'grabmux-failed-'))
  database = openDatabase(':memory:')
  open()
})
afterEach(() => {
  vi.useRealTimers()
  rmSync(logFolder, { recursive: true, force: true })
})

function fail(id: string, kind: FailureKind = 'refused', log = `${id}.log`) {
  vi.setSystemTime(Date.now() + 1000)
  writeFileSync(join(logFolder, log), 'what yt-dlp said')
  const subtitles = { languages: ['en'], embed: true }
  failed.add({ id, title: `Title ${id}` }, { quality: audio, subtitles }, { kind, log })
}
const titles = async () => (await failed.list()).map(({ title }) => title)
const logs = () => readdirSync(logFolder)

it('keeps the title of the site beside the name that the user gave a video in the queue', async () => {
  const quality = { kind: 'best', name: 'Our trip' } as const
  const queued = { videoId: 'a', title: 'Our trip', siteTitle: 'Red kites', quality }
  failed.addQueued(queued, { kind: 'refused', log: 'a.log' })
  expect(await failed.list()).toMatchObject([{ title: 'Our trip', siteTitle: 'Red kites' }])
  const [{ id } = { id: 0 }] = await failed.list()
  expect(failed.find(id)).toMatchObject({ title: 'Red kites', quality })
})

it('keeps the reason, the choices and the log, also after a restart', async () => {
  fail('a')
  fail('b', 'removed')
  open()
  expect(await titles()).toEqual(['Title b', 'Title a'])
  const [b] = await failed.list()
  expect(b).toMatchObject({ videoId: 'b', quality: audio, failure: 'removed', log: 'b.log' })
  expect(b!.failedAt).toBe(Date.now())
  expect(failed.find(b!.id)).toMatchObject({ subtitles: { languages: ['en'], embed: true } })
  expect(failed.logFile('b.log')).toBe(join(logFolder, 'b.log'))
  // Only what an entry names can be opened.
  expect(failed.logFile('../grabmux.db')).toBeUndefined()
})

it('lists a video once, with its last reason and without its first log', async () => {
  fail('a', 'network', 'first.log')
  fail('a', 'refused', 'second.log')
  expect(await failed.list()).toMatchObject([{ failure: 'refused', log: 'second.log' }])
  await vi.waitFor(() => expect(logs()).toEqual(['second.log']))
})

it('lets go of an entry and its log when the video was saved', async () => {
  fail('a')
  fail('b')
  failed.solve('a')
  failed.solve('never failed')
  expect(await titles()).toEqual(['Title b'])
  await vi.waitFor(() => expect(logs()).toEqual(['b.log']))
})

it('offers no log that is not there any more', async () => {
  fail('a')
  rmSync(join(logFolder, 'a.log'))
  expect(await failed.list()).toMatchObject([{ log: null }])
})

it('keeps the log of a removed entry only as long as it can come back', async () => {
  fail('a')
  const [{ id } = { id: 0 }] = await failed.list()
  expect(await failed.remove(id)).toEqual([])
  expect(logs()).toEqual(['a.log'])
  await saved.restore()
  expect(await failed.list()).toMatchObject([{ title: 'Title a', log: 'a.log' }])

  await failed.remove(id)
  saved.forgetRemoved()
  await saved.restore()
  expect(await titles()).toEqual([])
  await vi.waitFor(() => expect(logs()).toEqual([]))
})

it('is cleared and brought back together with the saved videos', async () => {
  const { history } = open()
  history.add({ id: 'c', title: 'Title c', durationSeconds: 5 }, audio, 'C:\\c')
  fail('a')
  fail('b')
  expect(await saved.remove()).toEqual([])
  expect(await titles()).toEqual([])
  // One of them has failed once more in the meantime.
  fail('b', 'removed', 'b-again.log')
  expect(await saved.restore()).toHaveLength(1)
  expect(await failed.list()).toMatchObject([
    { videoId: 'b', failure: 'removed' },
    { videoId: 'a', failure: 'refused' },
  ])
  await vi.waitFor(() => expect(existsSync(join(logFolder, 'b.log'))).toBe(false))
})

it('does not bring back what was saved in the meantime', async () => {
  const { history } = open()
  fail('a')
  await failed.remove()
  vi.setSystemTime(Date.now() + 1000)
  history.add({ id: 'a', title: 'Title a', durationSeconds: 5 }, audio, 'C:\\a')
  await saved.restore()
  expect(await titles()).toEqual([])
})

it('keeps the picture of a failed video', () => {
  const { pictures } = open()
  fail('a')
  database.prepare('INSERT INTO pictures VALUES (?, ?)').run('a', Uint8Array.from([1]))
  pictures.prune()
  expect(database.prepare('SELECT count(*) FROM pictures').pluck().get()).toBe(1)
})
