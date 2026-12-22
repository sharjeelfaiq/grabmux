import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { Programs } from '../../src/main/engines/store'
import { notSupportedReason, parseDetails, readDetails } from '../../src/main/video/read-details'
import { sample, sampleDetails } from './samples'

describe('parseDetails', () => {
  it('returns the title, channel, length, thumbnail and formats', () => {
    const details = sampleDetails('4k')
    expect(details).toMatchObject({
      id: 'sample4k_01',
      title: 'Sample 4K film: part 1/2',
      channel: 'Sample channel',
      durationSeconds: 635,
      thumbnailUrl: 'https://i.ytimg.com/vi/sample4k_01/maxresdefault.jpg',
    })
    expect(details.formats.map((f) => f.format_id)).toContain('401')
    expect(details.formats.map((f) => f.format_id)).not.toContain('sb0')
  })

  it.each(['live', 'upcoming', 'drm'])('reports a %s video as not supported', (reason) => {
    expect(parseDetails(sample(`${reason}.json`))).toEqual({ status: 'not-supported', reason })
  })

  it.each(['', 'null', '{"id":"x"}', '{"id":1,"title":"x"}'])('fails on %j', (text) => {
    expect(parseDetails(text).status).toBe('failed')
  })
})

it('recognises unsupported videos that yt-dlp reports as errors', () => {
  expect(notSupportedReason('ERROR: [youtube] x: This video is DRM protected')).toBe('drm')
  expect(notSupportedReason('ERROR: [youtube] x: Premieres in 3 hours')).toBe('upcoming')
  expect(notSupportedReason('ERROR: This live event will begin in 2 days.')).toBe('upcoming')
  expect(notSupportedReason(sample('bot-check.txt'))).toBeUndefined()
})

it('runs yt-dlp with only the options that Grabmux sets', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'grabmux-details-'))
  try {
    const script = join(dir, 'fake.mjs')
    writeFileSync(
      script,
      `import { readFileSync, writeFileSync } from 'node:fs'
       writeFileSync(${JSON.stringify(join(dir, 'args.json'))}, JSON.stringify(process.argv.slice(2)))
       console.log(readFileSync(${JSON.stringify(join(import.meta.dirname, '../samples/hd-only.json'))}, 'utf8'))`,
    )
    const programs: Programs = {
      ytDlp: { path: process.execPath, version: '1', leadingArgs: [script] },
      deno: { path: 'C:\\engines\\deno.exe', version: '1' },
      ffmpeg: { path: 'C:\\app\\ffmpeg\\ffmpeg.exe', version: '1' },
      ffprobe: { path: 'C:\\app\\ffmpeg\\ffprobe.exe', version: '1' },
    }
    const link = 'https://www.youtube.com/watch?v=samplehd_01'
    const result = await readDetails(programs, link).result
    expect(result.status === 'ok' && JSON.parse(result.infoJson)).toMatchObject({
      id: 'samplehd_01',
    })
    const args = JSON.parse(readFileSync(join(dir, 'args.json'), 'utf8')) as string[]
    expect(args).toEqual(
      expect.arrayContaining([
        '--ignore-config',
        '--no-playlist',
        'deno:C:\\engines\\deno.exe',
        'C:\\app\\ffmpeg',
        '--dump-single-json',
      ]),
    )
    expect(args.slice(-2)).toEqual(['--', link])
    expect(args.join(' ')).not.toContain('cookies')
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
