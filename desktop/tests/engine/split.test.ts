import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import * as saving from '@platform/saving'
import type { Chapter } from '@shared/backend/files/chapters'
import { downloadSettings } from '@shared/backend/video/download-settings'
import { downloadVideo, type DownloadRequest } from '@shared/backend/downloads/download-video'
import { planSplit } from '@shared/backend/parts/split-video'
import type { QualityChoice } from '@shared/facts/video/quality'
import type { Split } from '@shared/facts/parts/split'
import { look, SECONDS, serveMinute } from './local-minute'
import type { LocalVideo } from './local-video'

// All of them begin at a full picture.
const chapter = (title: string, startSeconds: number, endSeconds: number): Chapter => ({
  ...{ title, startSeconds, endSeconds },
})
const CHAPTERS = [
  chapter('Intro', 0, 10),
  chapter('Song: one/two?', 10, 30),
  chapter('Intro', 30, 40),
  chapter('Last', 40, SECONDS),
]
const video = { id: 'localvid_01', title: 'A concert', durationSeconds: SECONDS }
const fileDetails = { title: video.title, channel: 'Kites', publishedOn: null, link: 'https://x.y' }

let root: string
let local: LocalVideo

vi.mock('@platform/saving', async (original) => ({ ...(await original<typeof saving>()) }))

beforeAll(async () => {
  root = mkdtempSync(join(tmpdir(), 'grabmux-split-'))
  local = await serveMinute(join(root, 'server'))
}, 60_000)
afterAll(() => {
  local.server.close()
  local.server.closeAllConnections()
  rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })
})

interface How extends Partial<DownloadRequest> {
  split?: never
  wanted?: Split
  all?: Chapter[]
}

function begin(name: string, quality: QualityChoice, how: How = {}) {
  const { wanted = {}, all = CHAPTERS, ...change } = how
  const saveFolder = change.saveFolder ?? join(root, name)
  mkdirSync(saveFolder, { recursive: true })
  const { programs, infoJson } = local
  const settings = downloadSettings(quality, [180])
  const split = planSplit({ chapters: all }, wanted)
  const request = { programs, infoJson, video, saveFolder, settings, split, chapters: all }
  return { saveFolder, run: downloadVideo({ ...request, ...change }) }
}

async function save(name: string, quality: QualityChoice, how?: How) {
  const { saveFolder, run } = begin(name, quality, how)
  const result = await run.result
  if (result.status !== 'saved') throw new Error(JSON.stringify(result))
  return { ...result, saveFolder, folders: readdirSync(saveFolder) }
}

const FOLDER = 'A concert [localvid_01]'
const NAMES = ['01 - Intro', '02 - Song one two', '03 - Intro', '04 - Last']

describe.concurrent('one file for each chapter', () => {
  it.each([
    ['mkv', { kind: 'best', container: 'mkv' }, ['vp9', 'opus']],
    ['mp4', { kind: 'compatible' }, ['h264', 'aac']],
    ['webm', { kind: 'audio' }, ['opus']],
    ['mp3', { kind: 'audio', format: 'mp3' }, ['mp3']],
    ['flac', { kind: 'audio', format: 'flac' }, ['flac']],
    ['wav', { kind: 'audio', format: 'wav' }, ['pcm_s16le']],
  ] as const)('splits a video into %s files', async (ending, quality, codecs) => {
    const { files, notes, folders, saveFolder } = await save(ending, quality, { fileDetails })
    expect(notes).toEqual([])
    expect(folders).toEqual([FOLDER])
    expect(readdirSync(join(saveFolder, FOLDER))).toEqual(NAMES.map((name) => `${name}.${ending}`))
    expect(files?.map(({ title }) => title)).toEqual(CHAPTERS.map(({ title }) => title))
    const found = files!.map(({ file }) => look(file))
    expect(found.map(({ seconds }) => seconds)).toEqual([10, 20, 10, 20])
    for (const one of found) expect(one).toMatchObject({ codecs, chapters: [] })
    const { tags } = found[1]!
    const lower = Object.fromEntries(Object.entries(tags).map(([k, v]) => [k.toLowerCase(), v]))
    expect(lower).toMatchObject({ title: 'Song: one/two?', album: 'A concert' })
  })

  it('leaves out chapters, keeps the numbers, and saves the whole video beside them', async () => {
    const wanted: Split = { without: [0, 40], keepsWhole: true }
    const quality = { kind: 'best', container: 'mkv' } as const
    const { file, files, saveFolder } = await save('whole', quality, { wanted })
    const [, two, three] = NAMES
    expect(readdirSync(join(saveFolder, FOLDER))).toEqual([
      ...[`${two}.mkv`, `${three}.mkv`, `${FOLDER}.mkv`],
    ])
    expect(files![0]).toEqual({ title: 'Whole video', file })
    expect(look(file)).toMatchObject({ seconds: SECONDS, chapters: { length: 4 } })
  })

  it('cuts the subtitles too, and asks the site for them once', async () => {
    const tracks = [{ id: 'en', name: 'English', isAutomatic: false }]
    const quality = { kind: 'compatible' } as const
    const beside = await save('beside', quality, { subtitles: { tracks, embed: false } })
    const folder = join(beside.saveFolder, FOLDER)
    expect(readdirSync(folder).filter((name) => name.endsWith('.srt'))).toEqual([
      '02 - Song one two.en.srt',
    ])
    expect(readFileSync(join(folder, '02 - Song one two.en.srt'), 'utf8')).toContain(
      '00:00:02,000 --> 00:00:04,000\nHello',
    )
    expect(beside.subtitles).toEqual({ saved: ['English'], missing: [], place: 'beside' })
    const inside = await save('inside', quality, { subtitles: { tracks, embed: true } })
    expect(inside.subtitles).toMatchObject({ saved: ['English'], place: 'inside' })
    expect(look(inside.files![1]!.file).codecs).toContain('mov_text')
  })

  it('splits into many chapters with the same name', async () => {
    const all = Array.from({ length: 60 }, (_, i) => chapter('Part', i, i + 1))
    const { files, saveFolder } = await save('many', { kind: 'audio', format: 'm4a' }, { all })
    const names = readdirSync(join(saveFolder, FOLDER))
    expect(files).toHaveLength(60)
    expect(names).toHaveLength(60)
    expect([names[0], names[59]]).toEqual(['01 - Part.m4a', '60 - Part.m4a'])
  })

  it('saves the whole video when one chapter cannot be cut out', async () => {
    // The third one lies behind the end of the file, although the site says otherwise.
    const all = [chapter('One', 0, 20), chapter('Two', 20, 40), chapter('Three', 90, 100)]
    const { files, notes, file, folders } = await save('broken', { kind: 'audio' }, { all })
    expect(files).toBeUndefined()
    expect(notes).toEqual(['not-split'])
    expect(folders).toEqual([`${FOLDER}.webm`])
    expect(look(file).seconds).toBe(SECONDS)
  })

  it('stops in the middle, and splits after going on without a new download', async () => {
    const { saveFolder, run } = begin(
      'stopped',
      { kind: 'compatible' },
      {
        onSplitting: (done) => {
          if (done > 0.4) void run.stop()
        },
      },
    )
    const stopped = await run.result
    if (stopped.status !== 'stopped') throw new Error(JSON.stringify(stopped))
    const { workFolder } = stopped
    const restarts: string[] = []
    const again = await save(
      'stopped',
      { kind: 'compatible' },
      { saveFolder, workFolder, onRestart: (reason) => void restarts.push(reason) },
    )
    expect(restarts).toEqual([])
    expect(again.files).toHaveLength(4)
    expect(again.folders).toEqual([FOLDER])
  })
})

it('leaves none of the files behind when one cannot be moved, and works the next time', async () => {
  const { moveWithoutOverwriting } = await vi.importActual<typeof saving>('@platform/saving')
  const move = vi.spyOn(saving, 'moveWithoutOverwriting')
  move.mockImplementation((source, folder, name, ending) =>
    name.startsWith('03')
      ? Promise.reject(new Error('ENOSPC: no space left on device'))
      : moveWithoutOverwriting(source, folder, name, ending),
  )
  const { saveFolder, run } = begin('full', { kind: 'audio' })
  const failed = await run.result
  move.mockRestore()
  if (failed.status !== 'failed') throw new Error(JSON.stringify(failed))
  expect(failed).toMatchObject({ step: 'download', output: expect.stringContaining('ENOSPC') })
  expect(readdirSync(join(saveFolder, FOLDER))).toEqual([])
  const { workFolder } = failed
  const again = await save('full', { kind: 'audio' }, { saveFolder, workFolder })
  expect(again.files).toHaveLength(4)
  expect(readdirSync(join(saveFolder, FOLDER))).toEqual(NAMES.map((name) => `${name}.webm`))
})
