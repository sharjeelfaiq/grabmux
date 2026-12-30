import { mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, relative } from 'node:path'
import { afterEach, beforeEach, expect, it } from 'vitest'
import type { DownloadRequest } from '@shared/backend/downloads/download-video'
import { dateOf, placeOf } from '@shared/backend/files/list-folder'
import { USUAL_NAMING, type Naming } from '@shared/facts/files/naming'
import { moveWithoutOverwriting } from '../../../src/main/platform/saving'

let saveFolder: string
beforeEach(() => void (saveFolder = mkdtempSync(join(tmpdir(), 'grabmux-naming-'))))
afterEach(() => rmSync(saveFolder, { recursive: true, force: true }))

const video = {
  id: 'aqz-KE-bpKQ',
  title: 'Big Buck Bunny',
  channel: 'Blender: films',
  publishedOn: '2014-11-10',
  durationSeconds: 596,
}
const kites = { list: 'Kites / 2026', number: null }
const requestOf = (naming: Partial<Naming>, more: Partial<DownloadRequest> = {}) =>
  ({
    saveFolder,
    video,
    naming: { ...USUAL_NAMING, ...naming },
    ...more,
  }) as unknown as DownloadRequest

/** Where a video goes, seen from the save folder. */
async function place(naming: Partial<Naming>, more?: Partial<DownloadRequest>) {
  const { folder, name } = await placeOf(requestOf(naming, more), 0)
  return join(relative(saveFolder, folder), name).replaceAll('\\', '/')
}

it.each<[Partial<Naming>, string]>([
  [{}, 'Big Buck Bunny [aqz-KE-bpKQ]'],
  [{ idInName: false }, 'Big Buck Bunny'],
  [{ fileName: 'channel' }, 'Blender films - Big Buck Bunny [aqz-KE-bpKQ]'],
  [{ fileName: 'date', idInName: false }, '2014-11-10 Big Buck Bunny'],
  [{ siteFolders: true }, 'YouTube/Big Buck Bunny [aqz-KE-bpKQ]'],
  [{ channelFolders: true }, 'Blender films/Big Buck Bunny [aqz-KE-bpKQ]'],
  [
    { siteFolders: true, channelFolders: true },
    'YouTube/Blender films/Big Buck Bunny [aqz-KE-bpKQ]',
  ],
])('names and sorts a video with %j', async (naming, expected) => {
  expect(await place(naming)).toBe(expected)
})

it('gives a list its own folder unless the user turned that off', async () => {
  const more = { place: { ...kites, number: '07' } }
  const name = '07 - Big Buck Bunny'
  expect(await place({ idInName: false }, more)).toBe(`Kites 2026/${name}`)
  const all = { idInName: false, siteFolders: true, channelFolders: true }
  expect(await place(all, more)).toBe(`YouTube/Kites 2026/${name}`)
  expect(await place({ ...all, listFolders: false }, more)).toBe(`YouTube/Blender films/${name}`)
})

it('can name the songs of an album in the short way', async () => {
  const more = { place: { list: 'Hills', number: null, album: { name: 'Hills', track: 3 } } }
  const long = 'Hills/Big Buck Bunny [aqz-KE-bpKQ]'
  expect(await place({}, more)).toBe(long)
  expect(await place({ shortAlbumNames: true }, more)).toBe('Hills/03 Big Buck Bunny')
  // The site knows the number and the title of the song better.
  const known = { ...video, song: { title: 'Bunny', track: 12 } }
  const own = { shortAlbumNames: true, fileName: 'channel' } as const
  expect(await place(own, { ...more, video: known })).toBe('Hills/12 Bunny')
  // Only in an album.
  expect(await place({ shortAlbumNames: true }, { place: kites })).toBe(
    long.replace('Hills', 'Kites 2026'),
  )
})

it.each([
  ['instagram:stories/kites/3570766765028588801', 'stories-kites-3570766765028588801'],
  ['instagram:stories/highlights/180909#357076', 'stories-highlights-180909-357076'],
  ['kick:kites/clip_01J8RGZRKH', 'kites-clip_01J8RGZRKH'],
  ['bluesky:did:plc:kite1/3kitered00001', 'did-plc-kite1-3kitered00001'],
])('makes a usable name out of %s', async (id, inName) => {
  expect(await place({}, { video: { ...video, id } as DownloadRequest['video'] })).toBe(
    `Big Buck Bunny [${inName}]`,
  )
})

it('leaves out what the site does not tell', async () => {
  const more = { video: { ...video, id: 'tiktok:730#2', channel: null, publishedOn: null } }
  const naming = { siteFolders: true, channelFolders: true } as const
  for (const fileName of ['channel', 'date'] as const) {
    expect(await place({ ...naming, fileName }, more)).toBe('TikTok/Big Buck Bunny [730-2]')
  }
  // Without the ID, a title of signs that no file may have still needs a name.
  const signs = { video: { ...more.video, title: '???' } }
  expect(await place({ idInName: false }, signs)).toBe('730-2')
})

it('shortens long names of every script and still opens on Windows', async () => {
  const long = {
    ...video,
    title: '\u0648\u06cc\u0688\u06cc\u0648 '.repeat(80),
    channel: 'k'.repeat(300),
  }
  const naming = { siteFolders: true, channelFolders: true, fileName: 'channel' } as const
  for (const idInName of [true, false]) {
    const { folder, name } = await placeOf(requestOf({ ...naming, idInName }, { video: long }), 20)
    expect(name).toMatch(/^k{15,60} - (\S+ ){3}/)
    expect(name).toMatch(/^k+ - \u0648\u06cc\u0688\u06cc\u0648 /)
    expect(join(folder, `${name} (99).mp4`).length).toBeLessThan(260)
    writeFileSync(join(folder, `${name}.mp4`), '')
    expect(readdirSync(folder)).toContain(`${name}.mp4`)
  }
})

it('keeps videos with the same title apart without the ID', async () => {
  for (const id of ['first_00001', 'second_0001']) {
    const more = { video: { ...video, id } }
    const { folder, name } = await placeOf(requestOf({ idInName: false }, more), 0)
    const source = join(saveFolder, 'part')
    writeFileSync(source, id)
    await moveWithoutOverwriting(source, folder, name, '.mp4')
  }
  expect(readdirSync(saveFolder)).toEqual(['Big Buck Bunny (2).mp4', 'Big Buck Bunny.mp4'])
})

it('knows the day a file gets', () => {
  expect(dateOf(requestOf({}))).toBeUndefined()
  expect(dateOf(requestOf({ fileDate: 'published' }))).toEqual(new Date(2014, 10, 10, 12))
  const unknown = { video: { ...video, publishedOn: null } }
  expect(dateOf(requestOf({ fileDate: 'published' }, unknown))).toBeUndefined()
})
