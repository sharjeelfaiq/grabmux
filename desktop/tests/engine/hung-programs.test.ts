import { copyFileSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import type { Programs } from '@shared/backend/engines/programs'
import { downloadSettings } from '@shared/backend/video/download-settings'
import { downloadVideo, type DownloadRequest } from '@shared/backend/downloads/download-video'
import { failureKind } from '@shared/backend/downloads/failure-kind'
import { buildProgram } from '../../scripts/csharp'
import { serveLocalVideo, type LocalVideo } from './local-video'

// Real programs that never answer. Only the clock of the watch goes faster.
const video = { id: 'localvid_01', title: 'Local: clip', durationSeconds: 3 }
let root: string
let local: LocalVideo
let hanging: Programs['ffmpeg']

beforeAll(async () => {
  root = mkdtempSync(join(tmpdir(), 'grabmux-hung-'))
  local = await serveLocalVideo(join(root, 'server'))
  const source = join(root, 'hangs.cs')
  writeFileSync(
    source,
    `class Hangs { static void Main() { System.Threading.Thread.Sleep(600000); } }`,
  )
  hanging = { path: join(root, 'hangs.exe'), version: '1' }
  buildProgram(source, hanging.path)
})
afterAll(() => {
  local.server.close()
  rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })
})
let clock: NodeJS.Timeout
/** Not before it hangs, because yt-dlp also needs a moment until its first word. */
let isFast: boolean
beforeEach(() => {
  const { setInterval: real } = globalThis
  isFast = true
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] })
  clock = real(() => isFast && vi.advanceTimersByTime(60_000), 100)
})
afterEach(() => {
  vi.useRealTimers()
  clearInterval(clock)
})

function request(name: string, programs: Partial<Programs>, change?: Partial<DownloadRequest>) {
  const saveFolder = join(root, name)
  mkdirSync(saveFolder)
  const log: string[] = []
  const wanted: DownloadRequest = {
    programs: { ...local.programs, ...programs },
    infoJson: local.infoJson,
    video,
    saveFolder,
    settings: downloadSettings({ kind: 'best' }, [180]),
    log: { write: (line: string) => void log.push(line) } as DownloadRequest['log'],
    ...change,
  }
  const starts = () => log.filter((line) => line.startsWith('> ') && /hangs/.test(line)).length
  return { wanted, saveFolder, starts }
}

it('names a video that could not be downloaded, after a second try', async () => {
  const script = join(root, 'hangs.mjs')
  writeFileSync(script, 'setInterval(() => undefined, 1000)')
  const ytDlp = { path: process.execPath, version: '1', leadingArgs: [script] }
  const { wanted, starts } = request('downloading', { ytDlp })
  const result = await downloadVideo(wanted).result
  if (result.status !== 'failed') throw new Error(JSON.stringify(result))
  expect([await failureKind(result, 'youtube'), starts()]).toEqual(['stuck', 2])
})

it('keeps the streams that could not be joined, and joins them later', async () => {
  const first = request('joining', {})
  mkdirSync(join(first.saveFolder, '.grabmux-1'))
  const workFolder = join(first.saveFolder, '.grabmux-1')
  for (const [from, to] of [
    ['vp9.webm', 'video.f243.webm'],
    ['opus.webm', 'video.f251.webm'],
  ] as const) {
    copyFileSync(join(root, 'server', from), join(workFolder, to))
  }
  const joining = { ...first.wanted, workFolder, mergeOnly: true }
  const stuck = { ...joining, programs: { ...local.programs, ffmpeg: hanging } }
  const result = await downloadVideo(stuck).result
  if (result.status !== 'failed') throw new Error(JSON.stringify(result))
  expect([await failureKind(result, 'youtube'), first.starts()]).toEqual(['merge', 2])
  expect(await downloadVideo(joining).result).toMatchObject({ status: 'saved' })
  expect(readdirSync(first.saveFolder)).toEqual(['Local clip [localvid_01].mkv'])
})

it('saves the original sound when converting never ends', async () => {
  const settings = downloadSettings({ kind: 'audio', format: 'mp3', level: 'high' }, [180])
  const { wanted, saveFolder, starts } = request('converting', {}, { settings })
  isFast = false
  // FFmpeg could check the file before, and hangs from here on.
  wanted.onConverting = () => {
    wanted.programs.ffmpeg = hanging
    isFast = true
  }
  const result = await downloadVideo(wanted).result
  expect(result).toMatchObject({ status: 'saved', notes: ['original-sound'] })
  expect(readdirSync(saveFolder)).toEqual(['Local clip [localvid_01].webm'])
  expect(starts()).toBe(2)
})
