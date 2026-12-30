import { describe, expect, it } from 'vitest'
import { downloadSettings } from '@shared/backend/video/download-settings'
import { qualityChoiceSchema } from '../../../../shared/src/facts/video/quality'

const available = [2160, 1440, 1080, 720]
const asMkv = ['--merge-output-format', 'mkv', '--remux-video', 'mkv']

describe('downloadSettings', () => {
  it('saves the best quality as MKV', () => {
    expect(downloadSettings({ kind: 'best' }, available)).toEqual({
      args: ['-f', 'bv*+ba/b', ...asMkv],
      container: 'mkv',
      expects: { video: true, audio: true },
    })
  })

  it('limits the resolution without a message when it exists', () => {
    const settings = downloadSettings({ kind: 'resolution', resolution: 1080 }, available)
    expect(settings.args).toEqual(['-f', 'bv*+ba/b', '-S', 'res:1080', ...asMkv])
    expect(settings.container).toBe('mkv')
    expect(settings.message).toBeUndefined()
  })

  it('uses the nearest lower resolution and says so', () => {
    const settings = downloadSettings({ kind: 'resolution', resolution: 1080 }, [2160, 720, 480])
    expect(settings.args).toContain('res:720')
    expect(settings.message).toBe('This video has no 1080p version. Grabmux will save it at 720p.')
  })

  it('uses the lowest resolution when nothing lower exists', () => {
    const settings = downloadSettings({ kind: 'resolution', resolution: 360 }, [1080, 720])
    expect(settings.args).toContain('res:720')
    expect(settings.message).toContain('720p')
  })

  it('saves the same streams as MP4 when that format is chosen', () => {
    const asMp4 = ['--merge-output-format', 'mp4', '--remux-video', 'mp4']
    expect(downloadSettings({ kind: 'best', container: 'mp4' }, available)).toMatchObject({
      args: ['-f', 'bv*+ba/b', ...asMp4],
      container: 'mp4',
    })
    const choice = { kind: 'resolution', resolution: 1080, container: 'mp4' } as const
    expect(downloadSettings(choice, available)).toMatchObject({
      args: ['-f', 'bv*+ba/b', '-S', 'res:1080', ...asMp4],
      container: 'mp4',
    })
  })

  it('saves an MP4 that plays anywhere', () => {
    expect(downloadSettings({ kind: 'compatible' }, available)).toMatchObject({
      args: ['-t', 'mp4'],
      container: 'mp4',
    })
  })

  it('keeps audio in its original format', () => {
    expect(downloadSettings({ kind: 'audio' }, available)).toEqual({
      args: ['-f', 'ba'],
      container: null,
      expects: { video: false, audio: true },
    })
  })

  it('takes another stream for M4A', () => {
    expect(downloadSettings({ kind: 'audio', format: 'm4a' }, available)).toEqual({
      args: ['-f', 'ba[ext=m4a][acodec^=mp4a]'],
      container: null,
      expects: { video: false, audio: true },
    })
  })

  it('takes the best sound for MP3, and converts it afterwards', () => {
    const settings = { args: ['-f', 'ba'], container: null, expects: { video: false, audio: true } }
    const mp3 = { kind: 'audio', format: 'mp3' } as const
    expect(downloadSettings(mp3, available)).toEqual({
      ...settings,
      makes: { format: 'mp3', kbps: 320 },
    })
    const small = downloadSettings({ ...mp3, level: 'small' }, available)
    expect(small).toEqual({ ...settings, makes: { format: 'mp3', kbps: 128 } })
  })

  it.each([
    ['opus', 'ba[acodec^=opus]/ba'],
    ['aac', 'ba[acodec^=mp4a]/ba'],
    ['flac', 'ba[acodec=flac]/ba'],
    ['wav', 'ba'],
  ] as const)('prefers what the site has as %s', (format, streams) => {
    const { args, makes } = downloadSettings({ kind: 'audio', format }, available)
    expect(args).toEqual(['-f', streams])
    expect(makes).toMatchObject({ format })
  })

  it.each([
    { kind: 'best' },
    { kind: 'compatible' },
    { kind: 'audio' },
    { kind: 'audio', format: 'm4a' },
  ] as const)('never re-encodes for %j', (choice) => {
    expect(downloadSettings(choice, available).args.join(' ')).not.toMatch(
      /recode|audio-format|-x\b/,
    )
  })
})

it('accepts only known choices', () => {
  expect(qualityChoiceSchema.safeParse({ kind: 'best' }).success).toBe(true)
  for (const bad of [
    { kind: 'x' },
    { kind: 'resolution' },
    { kind: 'best', container: 'avi' },
    { kind: 'audio', format: 'aiff' },
    { kind: 'audio', format: 'mp3', level: 'tiny' },
    { kind: 'resolution', resolution: '1' },
  ]) {
    expect(qualityChoiceSchema.safeParse(bad).success).toBe(false)
  }
})
