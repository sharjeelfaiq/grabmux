import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it } from 'vitest'
import type { Programs } from '@shared/backend/engines/programs'
import type { Database } from '@shared/backend/database/database'
import { HistoryStore } from '@shared/backend/database/history'
import { KeptListStore } from '@shared/backend/database/kept-lists'
import { PictureStore } from '@shared/backend/database/pictures'
import { SettingsStore } from '@shared/backend/database/settings'
import { Logs } from '@shared/backend/problems/logs'
import type { BackendOptions } from '@shared/backend/options'
import { Readings } from '@shared/backend/video/readings'
import { VideoLists } from '@shared/backend/lists/video-lists'
import { openDatabase } from '../../../src/main/database/open-database'

const CHANNEL = 'https://www.youtube.com/@kites/videos'
const PLAYLIST = 'https://www.youtube.com/playlist?list=PLkites_0000001'
const quality = { kind: 'best' } as const

let dir: string
let database: Database
let lists: VideoLists
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'grabmux-kept-'))
  database = openDatabase(':memory:')
  const script = join(dir, 'fake.mjs')
  // Reads what the site has now. One that stays has to be stopped.
  writeFileSync(
    script,
    `import { readFileSync } from 'node:fs'
     const { lines, error, stays } = JSON.parse(readFileSync(${JSON.stringify(join(dir, 'site.json'))}, 'utf8'))
     process.stdout.write(lines.join(''))
     if (error) { console.error(error); process.exitCode = 1 }
     if (stays) setInterval(() => {}, 1000)`,
  )
  const program = { path: process.execPath, version: '1', leadingArgs: [script] }
  const programs: Programs = { ytDlp: program, js: program, ffmpeg: program, ffprobe: program }
  const options = {
    programs: () => Promise.resolve(programs),
    logFolder: dir,
    updates: { lookForFix: () => Promise.resolve('none') },
    settings: new SettingsStore(database, dir),
    sessions: { saved: () => Promise.resolve([]) },
    kept: new KeptListStore(database),
    pictures: new PictureStore(database, () => Promise.resolve(null)),
  } as unknown as BackendOptions
  const logs = new Logs(options)
  const { signal } = new AbortController()
  lists = new VideoLists(options, logs, new Readings(options, logs, signal), signal)
})
afterEach(async () => {
  await lists.close()
  await lists.kept.stop()
  rmSync(dir, { recursive: true, force: true, maxRetries: 5 })
})

/** What the site has now. A name with an exclamation mark is a private video. */
function site(
  names: string,
  { ie_key, ...more }: { error?: string; stays?: boolean; ie_key?: string } = {},
) {
  const facts = { playlist_title: 'Kites', playlist_channel: 'Kites' }
  const lines = names.split(' ').map((name) => {
    const id = name.replace('!', '')
    const title = name.endsWith('!') ? '[Private video]' : `Video ${id}`
    return `video ${JSON.stringify({ id, title, ie_key, ...facts })}\n`
  })
  writeFileSync(join(dir, 'site.json'), JSON.stringify({ lines: names ? lines : [], ...more }))
}
async function keep(link: string): Promise<number> {
  await lists.open({ link })
  return lists.kept.add({ link, quality })[0]!.id
}
const saved = (id: string) =>
  new HistoryStore(database).add({ id, title: id, durationSeconds: null }, quality, 'x.mp4')
/** The new videos, as they are shown. */
function shown(id: number): string {
  const reply = lists.kept.show({ id })
  return reply.status === 'ok' ? reply.entries.map((entry) => entry.id).join(' ') : reply.status
}
const [KNOWN, MORE] = ['e f g h i j', 'k l m n o p']

it('finds what is new since a channel was kept, and ends at the known videos', async () => {
  site(`${KNOWN} ${MORE}`)
  const id = await keep(CHANNEL)
  expect(lists.kept.list()).toMatchObject([
    { link: CHANNEL, title: 'Kites', folder: 'Kites', lookedAt: null, found: 0, isGone: false },
  ])

  // It would never end by itself.
  site(`c d! ${KNOWN} ${MORE}`, { stays: true })
  const reply = await lists.kept.look({ id })
  expect(reply.failure).toBeNull()
  expect(reply.lists[0]).toMatchObject({ found: 1, title: 'Kites' })
  expect(reply.lists[0]?.lookedAt).toBeGreaterThan(0)
  expect(shown(id)).toBe('c')

  // The private one is public now, and another came. Nothing was lost in the meantime.
  site(`a c d ${KNOWN}`)
  await lists.kept.look({ id })
  expect(shown(id)).toBe('a c d')
})

it('says so when nothing is new', async () => {
  site(KNOWN)
  const id = await keep(CHANNEL)
  const { lists: after, failure } = await lists.kept.look({ id })
  expect(failure).toBeNull()
  expect(after[0]).toMatchObject({ found: 0 })
  expect(after[0]?.lookedAt).not.toBeNull()
})

it('still finds the others after some new videos were taken', async () => {
  site(KNOWN)
  const id = await keep(CHANNEL)
  const many = 'n1 n2 n3 n4 n5 n6 n7 n8'
  site(`${many} ${KNOWN}`)
  await lists.kept.look({ id })
  lists.kept.skip({ id, videoIds: ['n1', 'n2', 'n3', 'n4', 'n5'] })
  saved('n6')
  expect(lists.kept.list()[0]?.found).toBe(2)
  expect(shown(id)).toBe('n7 n8')
  await lists.kept.look({ id })
  expect(shown(id)).toBe('n7 n8')

  // Once all of them are out of the way, the next look can end at them.
  lists.kept.skip({ id })
  await lists.kept.look({ id })
  site(`z ${many}`, { stays: true })
  await lists.kept.look({ id })
  expect(shown(id)).toBe('z')
})

it('reads a playlist to its end, where new videos can be', async () => {
  site(KNOWN)
  const id = await keep(PLAYLIST)
  site(`${KNOWN} y z`)
  await lists.kept.look({ id })
  expect(shown(id)).toBe('y z')
  // One was taken out of the playlist before it was saved.
  site(`${KNOWN} z`)
  await lists.kept.look({ id })
  expect(shown(id)).toBe('z')
})

it('marks a list that is gone, until it is there again', async () => {
  site(KNOWN)
  const id = await keep(PLAYLIST)
  site('', { error: 'ERROR: [youtube:tab] x: YouTube said: The playlist does not exist.' })
  expect(await lists.kept.look({ id })).toMatchObject({ failure: null, lists: [{ isGone: true }] })
  site(KNOWN)
  expect(await lists.kept.look({ id })).toMatchObject({ failure: null, lists: [{ isGone: false }] })
})

it('changes nothing when the list was not read to its end', async () => {
  site(KNOWN)
  const id = await keep(PLAYLIST)
  site(`x ${KNOWN}`, { error: 'ERROR: [youtube:tab] x: Sign in to confirm you’re not a bot.' })
  const { failure } = await lists.kept.look({ id })
  expect(failure).toMatchObject({ kind: 'bot-check', site: 'youtube' })
  expect(failure?.signIn).toBeUndefined()
  expect(lists.kept.list()[0]).toMatchObject({ found: 0, lookedAt: null, isGone: false })
  // The site is not asked again before the user says so.
  site(`x ${KNOWN}`)
  const again = await lists.kept.look({ id })
  expect(again.failure?.askedAt).toBeGreaterThan(0)
  expect(again.lists[0]?.found).toBe(0)
})

it('can be stopped, changed and removed', async () => {
  site(KNOWN)
  const id = await keep(PLAYLIST)
  site(`x ${KNOWN}`, { stays: true })
  const look = lists.kept.look({ id })
  await new Promise((done) => setTimeout(done, 300))
  await lists.kept.stop()
  expect(await look).toMatchObject({ failure: null, lists: [{ found: 0, lookedAt: null }] })

  const sound = { kind: 'audio' } as const
  expect(
    lists.kept.change({ id, quality: sound, folder: 'My kites', collection: null }),
  ).toMatchObject([{ quality: sound, folder: 'My kites' }])
  // Keeping it once more changes nothing.
  site(KNOWN)
  expect(await keep(PLAYLIST)).toBe(id)
  expect(lists.kept.list()).toMatchObject([{ folder: 'My kites' }])
  expect(lists.kept.remove({ id })).toEqual([])
  expect(lists.kept.show({ id }).status).toBe('rejected')
})

it('keeps only the list that is open', async () => {
  site(KNOWN)
  await lists.open({ link: PLAYLIST })
  expect(() => lists.kept.add({ link: CHANNEL, quality })).toThrow('not open')
})

it('looks in a profile of TikTok until it has seen enough, and keeps what it found', async () => {
  const ie_key = 'TikTok'
  site('1 2 3 4 5 6', { ie_key })
  const id = await keep('https://www.tiktok.com/@kites')
  site('9 1 2 3 4 5 6', { ie_key, stays: true })
  await lists.kept.look({ id })
  expect(shown(id)).toBe('tiktok:9')
  // TikTok does not always answer a guest, which does not mean that the profile is gone.
  site('', { error: 'ERROR: [tiktok:user] kites: Unable to extract secondary user ID' })
  const { failure, lists: after } = await lists.kept.look({ id })
  expect(failure).toMatchObject({ kind: 'extraction', site: 'tiktok' })
  expect(after).toMatchObject([{ isGone: false, found: 1 }])
  site('', { error: "ERROR: [tiktok:user] kites: This user's account is private." })
  expect((await lists.kept.look({ id })).lists).toMatchObject([{ isGone: true }])
})
