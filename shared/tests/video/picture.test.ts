import { describe, expect, it } from 'vitest'
import {
  codecOf,
  differences,
  matching,
  versionName,
  type Version,
} from '../../src/facts/video/picture'
import { versionFor } from '../../src/facts/video/choose-version'
import { qualityChoiceSchema, qualityName, withPicture } from '../../src/facts/video/quality'

const version = (id: string, resolution: number, more: Partial<Version> = {}): Version => ({
  ...{ id, resolution, codec: 'vp9', fps: 30, isHdr: false, estimatedBytes: 100, fits: [] },
  ...more,
})
const all = [
  version('337', 2160, { fps: 60, isHdr: true }),
  version('401', 2160, { fps: 60, codec: 'av1' }),
  version('299', 1080, { fps: 60, codec: 'h264' }),
  version('248', 1080),
  version('136', 720, { codec: 'h264' }),
]
const idFor = (choice: Parameters<typeof versionFor>[1]) => versionFor(all, choice).version?.id

describe('wishes for the picture', () => {
  it('knows the types by the names that sites use', () => {
    expect(
      ['avc1.64002a', 'hev1.1', 'vp09.00', 'vp9', 'av01.0', 'bytevc2', null].map(codecOf),
    ).toEqual(['h264', 'h265', 'vp9', 'vp9', 'av1', null, null])
  })

  it('takes the best version without any', () => {
    expect(idFor({ kind: 'best' })).toBe('337')
    expect(idFor({ kind: 'resolution', resolution: 1440 })).toBe('299')
  })

  it('takes the best one that meets them', () => {
    expect(idFor({ kind: 'best', picture: { noHdr: true } })).toBe('401')
    expect(idFor({ kind: 'best', picture: { codec: 'h264' } })).toBe('299')
    expect(idFor({ kind: 'best', picture: { codec: 'h264', isSlow: true } })).toBe('136')
    expect(idFor({ kind: 'resolution', resolution: 1080, picture: { isSlow: true } })).toBe('248')
  })

  it('names those that the video cannot meet and follows the others', () => {
    const picture = { codec: 'h265', isSlow: true } as const
    expect(versionFor(all, { kind: 'best', picture })).toEqual({
      version: all[3],
      unmet: ['H.265'],
    })
  })

  it('takes one exact version, and says when it is gone', () => {
    const choice = { kind: 'resolution', resolution: 720 } as const
    expect(idFor({ ...choice, picture: { version: '248' } })).toBe('248')
    expect(versionFor(all, { ...choice, picture: { version: '9' } })).toEqual({
      version: all[4],
      unmet: ['exactly the chosen picture'],
    })
  })

  it('counts an unknown speed as slow', () => {
    const [only] = matching([version('1', 360, { fps: null })], { isSlow: true }).left
    expect(only?.id).toBe('1')
  })

  it('shows only what makes a difference', () => {
    expect(differences(all)).toEqual({ codecs: ['h264', 'vp9', 'av1'], hdr: true, speed: true })
    expect(differences([all[4]!])).toEqual({ codecs: ['h264'], hdr: false, speed: false })
  })

  it('has names for people', () => {
    expect(versionName(all[0]!)).toBe('2160p, VP9, 60 fps, HDR')
    const wish = { codec: 'h264', noHdr: true, isSlow: true } as const
    expect(qualityName(withPicture({ kind: 'best', container: 'webm' }, wish))).toBe(
      'Best quality (WebM, H.264, no HDR, 30 fps)',
    )
  })

  it('belongs only to a choice of a resolution', () => {
    expect(withPicture({ kind: 'audio' }, { codec: 'h264' })).toEqual({ kind: 'audio' })
    expect(withPicture({ kind: 'best', picture: { noHdr: true } }, {})).toEqual({ kind: 'best' })
  })

  it('refuses a name that yt-dlp would read as a filter', () => {
    const of = (id: string) =>
      qualityChoiceSchema.safeParse({ kind: 'best', picture: { version: id } }).success
    expect(of('hls-1080p')).toBe(true)
    expect(of("1']+ba")).toBe(false)
  })
})
