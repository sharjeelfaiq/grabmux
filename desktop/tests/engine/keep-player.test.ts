import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { keepPlayers } from '@shared/backend/engines/additions/keep-player'
import type { Programs } from '@shared/backend/engines/programs'
import { readDetails } from '@shared/backend/video/read-details'
import { serveLocalYouTube, type LocalYouTube } from './local-youtube'

const vendor = join(import.meta.dirname, '../../vendor')
const LINK = 'https://www.youtube.com/watch?v=localvid_01'

let root: string
let youtube: LocalYouTube
let programs: Programs

beforeEach(async () => {
  // If a request ever escaped the test, it would end here and not at YouTube.
  for (const name of ['HTTPS_PROXY', 'https_proxy']) vi.stubEnv(name, 'http://127.0.0.1:9')
  root = mkdtempSync(join(tmpdir(), 'grabmux-kept-'))
  youtube = await serveLocalYouTube()
  const keep = await keepPlayers({ cache: join(root, 'cache'), plugins: join(root, 'plugins') })
  youtube.redirectTo(keep!.plugins)
  const program = (path: string) => ({ path: join(vendor, path), version: 'test' })
  programs = {
    ytDlp: { ...program('yt-dlp/yt-dlp.exe'), keep: keep! },
    js: program('deno/deno.exe'),
    ffmpeg: program('ffmpeg/ffmpeg.exe'),
    ffprobe: program('ffmpeg/ffprobe.exe'),
  }
})
afterEach(() => {
  youtube.close()
  vi.unstubAllEnvs()
  rmSync(root, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 })
})

/** Reads the video, and says which streams it has and how often the player was fetched. */
async function read() {
  youtube.requests.length = 0
  const result = await readDetails(programs, LINK).result
  if (result.status !== 'ok') throw new Error(JSON.stringify(result))
  const { formats } = JSON.parse(result.infoJson) as { formats: { url: string }[] }
  return {
    streams: formats.map(({ url }) => url.replace(/^.*invalid/, '')),
    players: youtube.requests.filter((path) => path.startsWith('/s/player/')).length,
  }
}

const STREAMS = ['/251?n=sdrawrof', '/248?n=sdrawrof', '/137?n=sdrawrof']
const kept = () =>
  readdirSync(join(root, 'cache'), { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name))

it('fetches the player for the first video only, and finds the same streams', async () => {
  const first = await read()
  expect(first.streams.sort()).toEqual([...STREAMS].sort())
  expect(first.players).toBe(1)
  const second = await read()
  expect(second.streams.sort()).toEqual(first.streams)
  expect(second.players).toBe(0)

  // Nothing about the video or a person is kept, also not what another part of yt-dlp hands over.
  expect(readdirSync(join(root, 'cache')).sort()).toEqual(['challenge-solver', 'youtube-sts'])
  const text = kept().map((file) => readFileSync(file, 'utf8'))
  expect(text.join()).not.toMatch(/localvid|forwards|sdrawrof|private-token/)
})

it('keeps both players that a sign-in needs, and nothing of the sign-in', async () => {
  const cookies = join(root, 'cookies.txt')
  const line = (name: string) => `.youtube.com\tTRUE\t/\tTRUE\t2000000000\t${name}\tprivate-token`
  writeFileSync(
    cookies,
    `# Netscape HTTP Cookie File\n${['SAPISID', 'LOGIN_INFO'].map(line).join('\n')}\n`,
  )
  programs.ytDlp.leadingArgs = ['--cookies', cookies]
  const first = await read()
  expect(first.players).toBe(2)
  expect(await read()).toEqual({ ...first, players: 0 })
  expect(kept().filter((file) => file.includes('challenge-solver'))).toHaveLength(2)
  expect(
    kept()
      .map((file) => readFileSync(file, 'utf8'))
      .join(),
  ).not.toMatch(/private-token/)
})

// Nine starts of the real yt-dlp and Deno take more than a minute on a busy computer.
it('fetches a new version of the player, and removes the oldest', async () => {
  for (let version = 1; version <= 8; version++) {
    youtube.player = `0000000${version}`
    expect((await read()).players).toBe(1)
  }
  expect(readdirSync(join(root, 'cache/challenge-solver'))).toHaveLength(6)
  expect((await read()).players).toBe(0)
}, 180_000)

it('fetches the player again when a kept file is damaged', async () => {
  const { streams } = await read()
  for (const file of kept()) {
    const { sum, data } = JSON.parse(readFileSync(file, 'utf8')) as { sum: string; data: unknown }
    const damaged = typeof data === 'number' ? data + 1 : String(data).replace('reverse', 'sort')
    writeFileSync(file, JSON.stringify({ sum, data: damaged }))
  }
  expect(await read()).toEqual({ streams, players: 1 })
  expect((await read()).players).toBe(0)
  for (const file of kept()) writeFileSync(file, '{')
  expect(await read()).toEqual({ streams, players: 1 })
})

it('reads as usual when nothing can be written', async () => {
  writeFileSync(join(root, 'cache'), 'This is a file, so it cannot be a folder.')
  expect((await read()).players).toBe(1)
  expect((await read()).players).toBe(1)
})

it('reads the whole video of a clip, and which part the clip is', async () => {
  const link = 'https://www.youtube.com/clip/UgkxMadeUpClip0000000000000000000001'
  const result = await readDetails(programs, link).result
  if (result.status !== 'ok') throw new Error(JSON.stringify(result))
  const { id, title, durationSeconds, clip } = result.details
  expect([id, title, durationSeconds]).toEqual(['localvid_01', 'Local: clip', 3])
  expect(clip).toEqual({ id: 'localvid_01', start: 1, end: 2.5 })
  // Otherwise yt-dlp would download only the clip, also when the user wants everything.
  expect(JSON.parse(result.infoJson)).not.toHaveProperty('section_start')
})
