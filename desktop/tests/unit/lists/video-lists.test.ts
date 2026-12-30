import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Programs } from '@shared/backend/engines/programs'
import { SettingsStore } from '@shared/backend/database/settings'
import { Logs } from '@shared/backend/problems/logs'
import type { BackendOptions } from '@shared/backend/options'
import { Readings } from '@shared/backend/video/readings'
import { VideoLists } from '@shared/backend/lists/video-lists'

const ID = 'PLkites_0000001'
const link = `https://www.youtube.com/playlist?list=${ID}`
const facts = { playlist_title: 'Kites', playlist_uploader: 'Someone', playlist_count: 4 }

import { openDatabase } from '../../../src/main/database/open-database'

let dir: string
let lists: VideoLists
let know: ReturnType<typeof vi.fn>
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'grabmux-lists-'))
})
afterEach(async () => {
  await lists.close()
  rmSync(dir, { recursive: true, force: true, maxRetries: 5 })
})

/** A stand-in for yt-dlp that prints these lines, and stays if it is told to. */
function speaking(lines: string[], { stays = false, error = '' } = {}) {
  const script = join(dir, 'fake.mjs')
  writeFileSync(
    script,
    `import { writeFileSync } from 'node:fs'
     writeFileSync(${JSON.stringify(join(dir, 'args.json'))}, JSON.stringify(process.argv.slice(2)))
     process.stdout.write(${JSON.stringify(lines.map((line) => `${line}\n`).join(''))})
     if (${JSON.stringify(error)}) { console.error(${JSON.stringify(error)}); process.exitCode = 1 }
     if (${stays}) setInterval(() => {}, 1000)`,
  )
  const program = { path: process.execPath, version: '1', leadingArgs: [script] }
  const programs: Programs = { ytDlp: program, js: program, ffmpeg: program, ffprobe: program }
  know = vi.fn()
  const options = {
    pictures: { know },
    programs: () => Promise.resolve(programs),
    logFolder: dir,
    updates: { lookForFix: () => Promise.resolve(undefined) },
    settings: new SettingsStore(openDatabase(':memory:'), dir),
    sessions: { saved: () => Promise.resolve([]) },
  } as unknown as BackendOptions
  const logs = new Logs(options)
  const { signal } = new AbortController()
  lists = new VideoLists(options, logs, new Readings(options, logs, signal), signal)
}
const video = (id: string, more: object) => `video ${JSON.stringify({ id, ...facts, ...more })}`

it('only reads, as a guest, and passes the shortest link on', async () => {
  speaking([video('a', { title: 'A' })])
  await lists.open({ link: `${link}&si=who-shared-it` })
  const args = JSON.parse(readFileSync(join(dir, 'args.json'), 'utf8')) as string[]
  expect(args).toEqual(
    expect.arrayContaining([
      '--ignore-config',
      '--simulate',
      '--flat-playlist',
      'youtubetab:approximate_date',
    ]),
  )
  expect(args.lastIndexOf('--yes-playlist')).toBeGreaterThan(args.indexOf('--no-playlist'))
  expect(args.slice(-2)).toEqual(['--', link])
  expect(args.join(' ')).not.toContain('cookies')
})

it('says what each video is, and why some cannot be saved', async () => {
  const thumbnails = [
    { url: 'large', width: 640 },
    { url: 'small', width: 120 },
    { url: 'fitting', width: 336 },
  ]
  speaking([
    video('a', { title: 'A', duration: 61.5, thumbnails, upload_date: '20260131' }),
    video('b', { title: '[Private video]' }),
    video('c', { title: '[Deleted video]' }),
    video('d', {}),
    video('e', { title: 'E', availability: 'subscriber_only' }),
    video('f', { title: 'F', live_status: 'is_live' }),
    video('g', { title: 'G', live_status: 'is_upcoming' }),
    video('h', { title: 'H', live_status: 'was_live', thumbnails: thumbnails.slice(1, 2) }),
    'video not json',
    'something else',
  ])
  const reply = await lists.open({ link })
  expect(reply).toMatchObject({ status: 'ok', title: 'Kites', owner: 'Someone', count: 4 })
  if (reply.status !== 'ok') return
  expect(reply.entries[0]).toEqual({
    id: 'a',
    title: 'A',
    durationSeconds: 61.5,
    thumbnailUrl: 'fitting',
    problem: null,
    list: null,
    channel: null,
    publishedOn: '2026-01-31',
  })
  expect(reply.entries.map(({ problem }) => problem)).toEqual([
    null,
    'private',
    'removed',
    'unavailable',
    'members-only',
    'live',
    'upcoming',
    null,
  ])
  expect(reply.entries.at(-1)?.thumbnailUrl).toBe('small')
  expect(reply).toMatchObject({ isComplete: true, isCutOff: false })
})

it('gives the first videos before the list is read to its end, and stops when it is closed', async () => {
  const lines = Array.from({ length: 150 }, (_, index) => video(`v${index}`, { title: 'V' }))
  speaking(lines, { stays: true })
  const reply = await lists.open({ link })
  expect(reply).toMatchObject({ status: 'ok', isComplete: false })
  const more = lists.more({ from: 100 })
  const again = lists.open({ link })
  // The page has gone on to something else.
  await expect(more).resolves.toMatchObject({ entries: [], isComplete: true })
  await lists.close()
  await expect(again).resolves.toEqual({ status: 'replaced' })
  await expect(lists.more({ from: 0 })).resolves.toMatchObject({ entries: [], isComplete: true })
})

it.each([
  ['ERROR: [youtube:tab] x: YouTube said: The playlist does not exist.', 'rejected'],
  ['WARNING: [youtube:tab] Unable to download webpage: HTTP Error 404: Not Found', 'rejected'],
  ['ERROR: Sign in to confirm you are not a bot', 'failed'],
  ['ERROR: something new', 'failed'],
])('explains "%s"', async (error, status) => {
  speaking([], { error })
  const reply = await lists.open({ link })
  expect(reply.status).toBe(status)
})

describe('a channel', () => {
  const channel = 'https://www.youtube.com/@kites'
  const facts = { playlist_title: 'Kites - Videos', playlist_channel: 'Kites' }
  const entry = (id: string, more: object) => `video ${JSON.stringify({ id, ...facts, ...more })}`

  it('has its own name, and marks what is only for members', async () => {
    const isForMembers = { title: 'B', availability: 'subscriber_only' }
    speaking([entry('a', { title: 'A' }), entry('b', isForMembers)])
    const reply = await lists.open({ link: `${channel}/videos` })
    expect(reply).toMatchObject({ status: 'ok', title: 'Kites', owner: null, count: null })
    if (reply.status !== 'ok') return
    expect(reply.entries.map(({ problem }) => problem)).toEqual([null, 'members-only'])
  })

  it('shows its playlists with their links, without the mixes made for one person', async () => {
    const isList = (list: string) => ({
      title: list,
      ie_key: 'YoutubeTab',
      url: `https://www.youtube.com/playlist?list=${list}`,
    })
    speaking([entry('x', isList(ID)), entry('y', isList('RDmix_0000001'))])
    const reply = await lists.open({ link: `${channel}/playlists` })
    expect(reply).toMatchObject({ entries: [{ title: ID, list: link }] })
  })

  it('tells which parts it has, also when some are missing', async () => {
    speaking([`tab ${channel}/shorts`, `tab ${channel}/playlists`], {
      error: 'ERROR: [youtube:tab] @kites: This channel does not have a streams tab',
    })
    expect(await lists.tabs({ link: channel })).toEqual(['shorts', 'playlists'])
    const args = JSON.parse(readFileSync(join(dir, 'args.json'), 'utf8')) as string[]
    const others = ['shorts', 'streams', 'playlists'].map((tab) => `${channel}/${tab}`)
    expect(args.slice(-4)).toEqual(['--', ...others])
    expect(args).toEqual(expect.arrayContaining(['--ignore-config', '--simulate']))
    expect(await lists.tabs({ link })).toEqual([])
  })

  it.each([
    ['ERROR: [youtube:tab] @kites: This channel does not have a videos tab', { status: 'no-tab' }],
    [
      'ERROR: [youtube:tab] @kites: Unable to download API page: HTTP Error 404: Not Found',
      { status: 'rejected', message: expect.stringContaining('this channel') as string },
    ],
  ])('explains "%s"', async (error, expected) => {
    speaking([], { error })
    expect(await lists.open({ link: `${channel}/videos` })).toMatchObject(expected)
  })
})

describe('a list on TikTok', () => {
  const profile = 'https://www.tiktok.com/@kites'
  const collection = `${profile}/collection/Red%20ones-7300000000000000009`
  const clip = (id: number, more: object) => {
    const facts = { ie_key: 'TikTok', playlist_title: 'kites', duration: 12 }
    return `video ${JSON.stringify({ id: `${id}`, ...facts, ...more })}`
  }

  it('names its videos like a single one, and keeps the addresses of pictures from the page', async () => {
    const thumbnails = [
      { url: 'https://p16.example.com/moving' },
      { url: 'https://p16.example.com/still' },
    ]
    speaking([
      clip(1, { title: 'Red', upload_date: '20261222', thumbnails }),
      clip(2, { title: '' }),
    ])
    const reply = await lists.open({ link: `${profile}?lang=en` })
    expect(reply).toMatchObject({
      status: 'ok',
      title: 'kites',
      entries: [
        {
          id: 'tiktok:1',
          title: 'Red',
          publishedOn: '2026-12-22',
          thumbnailUrl: null,
          problem: null,
        },
        { id: 'tiktok:2', title: 'TikTok video #2', problem: null },
      ],
    })
    expect(know).toHaveBeenCalledWith({
      id: 'tiktok:1',
      thumbnailUrl: 'https://p16.example.com/still',
    })
    const args = JSON.parse(readFileSync(join(dir, 'args.json'), 'utf8')) as string[]
    expect(args.slice(-2)).toEqual(['--', profile])
    expect(args.join(' ')).not.toContain('cookies')
  })

  it('shows the first page at once', async () => {
    const lines = Array.from({ length: 16 }, (_, index) => clip(index, { title: 'Kite' }))
    speaking(lines, { stays: true })
    expect(await lists.open({ link: profile })).toMatchObject({ status: 'ok', isComplete: false })
  })

  it('takes the names of a collection from its link', async () => {
    speaking([clip(1, { title: 'Red' })])
    const names = { title: 'Red ones', owner: '@kites' }
    expect(await lists.open({ link: collection })).toMatchObject({ status: 'ok', ...names })
  })

  it.each([
    [profile, "This user's account is private. Log into an account that has access", 'only public'],
    [profile, 'This account does not have any videos posted', 'has no videos'],
    [profile, 'Unable to extract secondary user ID. If you are able to', 'only after a sign-in'],
  ])('explains %s with "%s"', async (link, error, words) => {
    speaking([], { error: `ERROR: [tiktok:user] kites: ${error}` })
    const message = expect.stringContaining(words) as string
    expect(await lists.open({ link })).toEqual({ status: 'rejected', message })
  })

  it('explains a collection that TikTok shows only as empty', async () => {
    speaking(['list {"title": "kites-Red%20ones"}'])
    const message = expect.stringContaining('only after a sign-in') as string
    expect(await lists.open({ link: collection })).toEqual({ status: 'rejected', message })
  })
})

it('keeps what was read when the rest cannot be read', async () => {
  speaking([video('a', { title: 'A' })], { error: 'ERROR: Unable to download API page' })
  await expect(lists.open({ link })).resolves.toMatchObject({
    status: 'ok',
    isComplete: true,
    isCutOff: true,
  })
})

it('refuses every other link without starting anything', async () => {
  speaking([])
  const programs = vi.fn()
  const { signal } = new AbortController()
  const logs = new Logs({} as never)
  const readings = new Readings({ programs } as never, logs, signal)
  lists = new VideoLists({ programs } as never, logs, readings, signal)
  for (const other of ['https://youtu.be/aqz-KE-bpKQ', '--exec=calc', 'https://example.com/']) {
    expect((await lists.open({ link: other })).status).toBe('rejected')
  }
  expect(programs).not.toHaveBeenCalled()
})
