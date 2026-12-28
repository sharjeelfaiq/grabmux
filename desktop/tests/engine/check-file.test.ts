import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { checkFile } from '@shared/backend/downloads/check-file'
import { AUDIO_INPUT, ffprobe, makeMedia, VIDEO_INPUT } from './local-video'

let dir: string
const files = { full: '', silent: '', audio: '', cover: '', cut: '', broken: '' }

beforeAll(() => {
  dir = mkdtempSync(join(tmpdir(), 'grabmux-check-'))
  const codecs = ['-c:v', 'libopenh264', '-c:a', 'aac']
  files.full = makeMedia(join(dir, 'full.mkv'), [...VIDEO_INPUT, ...AUDIO_INPUT, ...codecs])
  files.silent = makeMedia(join(dir, 'silent.mkv'), [...VIDEO_INPUT, '-c:v', 'libopenh264'])
  files.audio = makeMedia(join(dir, 'audio.m4a'), [...AUDIO_INPUT, '-c:a', 'aac'])
  files.cut = makeMedia(join(dir, 'cut.mkv'), ['-t', '1', '-i', files.full, '-c', 'copy'])
  const picture = makeMedia(join(dir, 'cover.png'), [...VIDEO_INPUT, '-frames:v', '1'])
  files.cover = makeMedia(join(dir, 'cover.m4a'), [
    ...['-i', files.audio, '-i', picture, '-map', '0', '-map', '1', '-c', 'copy'],
    ...['-disposition:v', 'attached_pic'],
  ])
  files.broken = join(dir, 'broken.mkv')
  writeFileSync(files.broken, readFileSync(files.full).subarray(0, 50))
})
afterAll(() => rmSync(dir, { recursive: true, force: true }))

const both = { video: true, audio: true, durationSeconds: 3 }
const check = (file: string, expected = both) => checkFile(ffprobe, file, expected)

describe('checkFile', () => {
  it('accepts a complete file', async () => {
    expect(await check(files.full)).toBeUndefined()
    expect(await check(files.full, { ...both, durationSeconds: 4 })).toBeUndefined()
  })

  it('accepts a length that the site rounded down, but nothing far from it', async () => {
    expect(await check(files.full, { ...both, durationSeconds: 1.5 })).toBeUndefined()
    const wrong = { kind: 'wrong-length' }
    expect(await check(files.full, { ...both, durationSeconds: 0.5 })).toMatchObject(wrong)
    expect(await check(files.full, { ...both, durationSeconds: 4.5 })).toMatchObject(wrong)
  })

  it('finds a missing stream', async () => {
    expect(await check(files.silent)).toEqual({ kind: 'no-audio' })
    expect(await check(files.audio)).toEqual({ kind: 'no-video' })
    expect(await check(files.cover)).toEqual({ kind: 'no-video' })
  })

  it('finds a missing ending', async () => {
    expect(await check(files.cut)).toMatchObject({ kind: 'wrong-length', expectedSeconds: 3 })
  })

  it('checks audio-only files for audio alone', async () => {
    expect(await check(files.audio, { ...both, video: false })).toBeUndefined()
  })

  it('reports files that cannot be read', async () => {
    expect(await check(files.broken)).toEqual({ kind: 'unreadable' })
    expect(await check(join(dir, 'missing.mkv'))).toEqual({ kind: 'unreadable' })
  })
})
