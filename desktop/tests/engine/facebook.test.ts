import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, expect, it, vi } from 'vitest'
import { keepPlayers } from '@shared/backend/engines/additions/keep-player'
import type { Programs } from '@shared/backend/engines/programs'
import { readDetails } from '@shared/backend/video/read-details'

// Several of Grabmux's additions to yt-dlp look at the same page of Facebook. So they are tried
// together, as in the app, with the real yt-dlp and a made-up page. Facebook is not contacted.
const vendor = join(import.meta.dirname, '../../vendor')
const ID = '900000000000001'

const page = (words: string) => {
  const video = { id: ID, playable_url: 'https://local.invalid/kites.mp4' }
  const box = { __bbox: { result: { data: { video } } } }
  const data = { require: [['RelayPrefetchedStreamCache', 'next', [], ['adp', box]]] }
  return `<title>Kites</title><script data-sjs>${JSON.stringify(data)}</script>${words}`
}
const madeUp = (text: string) => `
from yt_dlp.extractor.facebook import FacebookIE
FacebookIE._download_webpage = lambda self, *args, **kwargs: ${JSON.stringify(text)}
`

let root: string
let programs: Programs
let plugin: string
beforeAll(async () => {
  // If a request ever escaped the test, it would end here and not at Facebook.
  for (const name of ['HTTPS_PROXY', 'https_proxy']) vi.stubEnv(name, 'http://127.0.0.1:9')
  root = mkdtempSync(join(tmpdir(), 'grabmux-facebook-'))
  const keep = await keepPlayers({ cache: join(root, 'cache'), plugins: join(root, 'plugins') })
  const folder = join(keep!.plugins, 'test', 'yt_dlp_plugins', 'extractor')
  mkdirSync(folder, { recursive: true })
  plugin = join(folder, 'made_up_page.py')
  const program = (path: string) => ({ path: join(vendor, path), version: 'test' })
  programs = {
    ytDlp: { ...program('yt-dlp/yt-dlp.exe'), keep: keep! },
    js: program('deno/deno.exe'),
    ffmpeg: program('ffmpeg/ffmpeg.exe'),
    ffprobe: program('ffmpeg/ffprobe.exe'),
  }
})
afterAll(() => {
  vi.unstubAllEnvs()
  rmSync(root, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 })
})

async function read(words: string) {
  writeFileSync(plugin, madeUp(page(words)))
  return readDetails(programs, `https://www.facebook.com/watch/?v=${ID}`).result
}
const forWhom = (name: string) => `{"privacy_scope":{"icon_image":{"name":"${name}"}}}`

it('reads a public video', async () => {
  const result = await read(forWhom('everyone'))
  if (result.status !== 'ok') throw new Error(JSON.stringify(result))
  expect(result.details.title).toContain('Kites')
  expect(JSON.parse(result.infoJson)).toMatchObject({ availability: 'public' })
})

it('refuses a video that is only for friends', async () => {
  const result = await read(forWhom('friends'))
  expect(result).toMatchObject({ status: 'not-supported', reason: 'private' })
})

it('notices that a stream is still running', async () => {
  // The made-up page has no pieces that could be recorded.
  const result = await read(`${forWhom('everyone')}{"is_live_streaming":true}`)
  expect(result).toMatchObject({ status: 'not-supported', reason: 'live' })
})
