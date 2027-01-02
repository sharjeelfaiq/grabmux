import { copyFileSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, expect, it } from 'vitest'
import { isMedia } from '@shared/backend/settings/is-media'
import { isSafeName } from '@shared/backend/send/safe-name'
import { AUDIO_INPUT, ffprobe, makeMedia, VIDEO_INPUT } from './local-video'

const VIDEOS = ['mp4', 'mkv', 'webm', 'mov', '3gp']
const SOUNDS = ['mp3', 'm4a', 'opus', 'ogg', 'flac', 'wav', 'aac', 'aiff', 'mka']
const PICTURES = ['jpg', 'JPEG', 'png', 'webp', 'gif', 'heic']

let dir: string
let video: string
let sound: string
beforeAll(() => {
  dir = mkdtempSync(join(tmpdir(), 'grabmux-media-'))
  video = makeMedia(join(dir, 'video.mkv'), [...VIDEO_INPUT, '-c:v', 'libopenh264'])
  sound = makeMedia(join(dir, 'sound.m4a'), [...AUDIO_INPUT, '-c:a', 'aac'])
})
afterAll(() => rmSync(dir, { recursive: true, force: true }))

/** A restored file has no ending while it is checked. */
const looksLike = (name: string, content: string | Buffer) => {
  const path = join(dir, 'coming')
  if (Buffer.isBuffer(content)) writeFileSync(path, content)
  else copyFileSync(content, path)
  return isMedia(ffprobe, path, name)
}
const text = (content: string) => Buffer.from(content, 'latin1')

it('knows a video and a sound of every ending that a backup can have', async () => {
  for (const ending of VIDEOS) {
    expect(isSafeName(`a.${ending}`)).toBe(true)
    expect(await looksLike(`a.${ending}`, video)).toBe(true)
  }
  for (const ending of SOUNDS) {
    expect(isSafeName(`a.${ending}`)).toBe(true)
    expect(await looksLike(`a.${ending}`, sound)).toBe(true)
  }
  expect(await looksLike('a.mp4', sound)).toBe(false)
  expect(await looksLike('a.mp3', video)).toBe(false)
})

it('knows a picture by what it begins with', async () => {
  const starts = ['\xff\xd8\xff\xe0', '\x89PNG\r\n\x1a\n', 'RIFF\0\0\0\0WEBP', 'GIF89a']
  for (const start of [...starts, '\0\0\0\x18ftypheic', '\0\0\0\x18ftypmif1']) {
    expect(await looksLike('a.jpg', text(`${start}and the rest of it`))).toBe(true)
  }
  for (const ending of PICTURES) {
    expect(isSafeName(`a.${ending}`)).toBe(true)
    expect(await looksLike(`a.${ending}`, text('\xff\xd8\xff\xe0'))).toBe(true)
  }
  expect(await looksLike('a.jpg', video)).toBe(false)
  expect(await looksLike('a.png', text(''))).toBe(false)
  expect(await isMedia(ffprobe, join(dir, 'missing'), 'a.png')).toBe(false)
  const large = Buffer.alloc(32 * 1024 * 1024 + 1)
  large.write('\xff\xd8\xff', 'latin1')
  expect(await looksLike('a.jpg', large)).toBe(false)
})

it('refuses a web page, a playlist, a program and a text, whatever they are called', async () => {
  const strangers = [
    '<!DOCTYPE html><html><body>Kites</body></html>',
    `#EXTM3U\n#EXTINF:3,\n${video}\n`,
    `ffconcat version 1.0\nfile '${video}'\n`,
    'MZ\x90\0\x03\0\0\0',
    'Only a text',
    '',
  ]
  for (const content of strangers) {
    for (const name of ['a.mp4', 'a.mp3', 'a.jpg', 'a.heic']) {
      expect(await looksLike(name, text(content))).toBe(false)
    }
  }
  for (const name of ['a.exe', 'a.txt', 'a.m3u8', 'mp4', 'a.mp4.lnk']) {
    expect(await looksLike(name, video)).toBe(false)
  }
})
