import { mkdirSync, mkdtempSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, expect, it } from 'vitest'
import { HistoryStore } from '@shared/backend/database/history'
import { SavedSubtitles } from '@shared/backend/text/saved-subtitles'
import { openDatabase } from '../../src/main/database/open-database'
import { filesBeside, readBeside } from '../../src/main/saved/saved-file'
import { ffmpeg, ffprobe, makeMedia, VIDEO_INPUT } from './local-video'

// Real files and the real FFmpeg. What it says is compared line by line.
let root: string
let subtitles: SavedSubtitles
let history: HistoryStore
const srt = (...words: string[]) =>
  words
    .map((text, at) => `${at + 1}\n00:00:0${at},500 --> 00:00:0${at + 1},400\n${text}\n`)
    .join('\n')

beforeAll(() => {
  root = mkdtempSync(join(tmpdir(), 'grabmux-saved-subtitles-'))
  history = new HistoryStore(openDatabase(':memory:'))
  const programs = { ffmpeg: { path: ffmpeg }, ffprobe: { path: ffprobe } }
  subtitles = new SavedSubtitles({
    ...{ history, filesBeside, readBeside },
    programs: () => Promise.resolve(programs as never),
  })
})
afterAll(() => rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }))

let round = 0
/** A saved video in a folder of its own, with this text in it for each name. */
function video(ending: 'mp4' | 'mkv' | 'webm', inside: Record<string, string> = {}): string {
  const folder = join(root, `${++round}`)
  mkdirSync(folder)
  const texts = Object.values(inside).map((text, at) => {
    const file = join(folder, `${at}.txt`)
    writeFileSync(file, text)
    return file
  })
  return makeMedia(join(folder, `Kites [abc].${ending}`), [
    ...VIDEO_INPUT,
    ...texts.flatMap((file) => ['-f', 'srt', '-i', file]),
    ...['-map', '0:v', ...texts.flatMap((_, at) => ['-map', `${at + 1}:s`])],
    ...['-c:v', ending === 'webm' ? 'libvpx-vp9' : 'libopenh264'],
    ...['-c:s', { mp4: 'mov_text', mkv: 'srt', webm: 'webvtt' }[ending]],
    ...Object.keys(inside).flatMap((name, at) => [
      `-metadata:s:s:${at}`,
      `${ending === 'mp4' ? 'handler_name' : 'title'}=${name}`,
    ]),
  ])
}
function save(file: string, finishedAt = Date.now() + 1000) {
  const about = { id: `works_${round}`, title: 'Kites', durationSeconds: 3 }
  const id = history.add(about as never, { kind: 'best' }, file, undefined, new Date(finishedAt))
  return { id, index: 0 }
}
const beside = (file: string, suffix: string, text: string) =>
  writeFileSync(file.replace(/\.\w+$/, suffix), text)
const names = async (wish: { id: number; index: number }) =>
  (await subtitles.list(wish)).map(({ name }) => name)
const lines = async (wish: { id: number; index: number }, name: string) => {
  const track = (await subtitles.list(wish)).find((one) => one.name === name)!
  return subtitles.lines({ ...wish, track: track.id })
}

it.each(['mp4', 'mkv', 'webm'] as const)('reads two languages inside %s', async (ending) => {
  const wish = save(
    video(ending, { English: srt('Hello', 'Two\nlines'), 'Urdu (automatic)': srt('یہاں سے') }),
  )
  expect(await names(wish)).toEqual(['English', 'Urdu, automatic'])
  const english = (await lines(wish, 'English'))!
  expect(english.map(({ text }) => text)).toEqual(['Hello', 'Two\nlines'])
  expect(english[1]!.from).toBeCloseTo(1.5, 1)
  expect(english[1]!.to).toBeCloseTo(2.4, 1)
  expect((await lines(wish, 'Urdu, automatic'))!.map(({ text }) => text)).toEqual(['یہاں سے'])
})

it('reads the files beside a video, and only those of this video', async () => {
  const file = video('mp4')
  beside(file, '.en.srt', srt('Hello'))
  beside(file, '.en-auto.vtt', 'WEBVTT\n\n00:00.500 --> 00:01.000\nhello\n')
  beside(file, '.hi-translated.srt', srt('नमस्ते'))
  beside(file, '.pt-BR.ass', 'x\nDialogue: 0,0:00:01.00,0:00:02.00,D,,0,0,0,,Bom dia')
  beside(file, '.en.lrc', '[00:01.00]Hello')
  beside(file, '.mine.txt', 'Hello')
  beside(file, ' two.en.srt', srt('Another video'))
  const wish = save(file)
  expect((await names(wish)).sort()).toEqual([
    ...['English', 'English, automatic', 'Hindi, machine translation', 'Portuguese (BR)'],
  ])
  expect(await lines(wish, 'Portuguese (BR)')).toEqual([{ from: 1, to: 2, text: 'Bom dia' }])
  expect((await lines(wish, 'English, automatic'))?.[0]?.text).toBe('hello')
})

it('has none for a video without subtitles, a damaged one and one that is gone', async () => {
  expect(await names(save(video('mp4')))).toEqual([])
  const damaged = video('mkv', { English: srt('Hello') })
  writeFileSync(damaged, 'no video')
  expect(await names(save(damaged))).toEqual([])
  const gone = video('mp4')
  const wish = save(gone)
  rmSync(gone)
  expect(await names(wish)).toEqual([])
  expect(await names({ id: 9999, index: 0 })).toEqual([])
  expect(await subtitles.lines({ id: 9999, index: 0, track: 'inside:0' })).toBeNull()
})

it('does not read what is damaged, too large, or newer than the video', async () => {
  const file = video('mp4')
  beside(file, '.en.srt', 'This is not a list of subtitles.')
  beside(file, '.de.srt', srt('Hallo').repeat(200_000))
  const wish = save(file)
  expect(await lines(wish, 'English')).toEqual([])
  expect(statSync(file.replace('.mp4', '.de.srt')).size).toBeGreaterThan(5_000_000)
  expect(await lines(wish, 'German')).toBeNull()

  const later = video('mp4')
  const old = save(later, Date.now() - 3_600_000)
  beside(later, '.en.srt', srt('Written by somebody else'))
  expect(await lines(old, 'English')).toBeNull()
})
