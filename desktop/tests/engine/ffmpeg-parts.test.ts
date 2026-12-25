import { execFileSync } from 'node:child_process'
import { copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import { ffmpeg, ffprobe } from './local-video'

const mobile = join(import.meta.dirname, '../../../mobile')

interface Parts {
  'cover.webp': string
  'text.srt': string
  steps: { name: string; args: string[]; streams: string[] }[]
}

/** The Android app tests its own FFmpeg with the same list. */
const parts = JSON.parse(
  readFileSync(join(mobile, 'tests/device/ffmpeg-parts.json'), 'utf8'),
) as Parts

const folder = mkdtempSync(join(tmpdir(), 'grabmux-parts-'))
copyFileSync(join(mobile, 'assets/self-test/self-test-audio.webm'), join(folder, 'sound.webm'))
writeFileSync(join(folder, 'cover.webp'), Buffer.from(parts['cover.webp'], 'base64'))
writeFileSync(join(folder, 'text.srt'), parts['text.srt'])
afterAll(() => rmSync(folder, { recursive: true, force: true }))

describe('FFmpeg writes and reads', () => {
  // Each step can use the file of the one before.
  it.each(parts.steps)('$name', ({ args, streams }) => {
    execFileSync(ffmpeg, ['-v', 'error', '-nostdin', '-y', ...args], { cwd: folder })
    const show = ['-v', 'error', '-show_entries', 'stream=codec_name', '-of', 'csv=p=0']
    const answer = execFileSync(ffprobe, [...show, args.at(-1) ?? ''], { cwd: folder })
    expect(answer.toString().trim().split(/\r?\n/)).toEqual(streams)
  })
})
