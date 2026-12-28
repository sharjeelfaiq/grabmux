import { describe, expect, it } from 'vitest'
import { downloadSettings } from '@shared/backend/video/download-settings'
import { listQualities, listVersions } from '@shared/backend/video/qualities'
import { estimateDownload } from '@shared/backend/video/estimate-size'
import { versionName } from '../../../../shared/src/facts/video/picture'
import type { QualityChoice } from '../../../../shared/src/facts/video/quality'
import { sampleDetails } from '../samples'

const film = sampleDetails('4k')
const onlyH264 = sampleDetails('hd-only')
const versions = listVersions(film)

const settingsFor = (choice: QualityChoice, details = film) =>
  downloadSettings(choice, [], {
    ...{ isInside: false, isCertain: true },
    versions: listVersions(details),
  })
const streams = (choice: QualityChoice, details = film) => {
  const { args } = settingsFor(choice, details)
  return args[args.indexOf('-f') + 1]
}
const idOf = (resolution: number, codec: string) =>
  versions.find((one) => one.resolution === resolution && one.codec === codec)?.id

describe('the versions of a video', () => {
  it('has the same best one for each resolution as the usual choice', () => {
    for (const { resolution, estimatedBytes } of listQualities(film)) {
      const first = versions.find((one) => one.resolution === resolution)
      expect(first).toMatchObject({ estimatedBytes })
    }
  })

  it('lists each picture once', () => {
    const names = versions.map(versionName)
    expect(new Set(names).size).toBe(names.length)
  })

  it('knows which file types fit', () => {
    const fits = (codec: string) => versions.find((one) => one.codec === codec)?.fits
    expect(fits('vp9')).toEqual(['webm'])
    expect(fits('av1')).toEqual(['webm'])
    expect(fits('h264')).toEqual(['mov'])
  })
})

describe('settings for wishes', () => {
  it('leaves the usual choices to yt-dlp', () => {
    expect(streams({ kind: 'best', container: 'mp4' })).toBe('bv*+ba/b')
  })

  it.each(['h264', 'vp9', 'av1'] as const)('names the best picture in %s', (codec) => {
    const best = versions.find((one) => one.codec === codec)!
    const choice = { kind: 'best', container: 'mkv', picture: { codec } } as const
    expect(streams(choice)).toBe(
      `bv*[format_id='${best.id}']+ba/b*[format_id='${best.id}']/bv*+ba/b`,
    )
    expect(settingsFor(choice)).toMatchObject({ container: 'mkv' })
    expect(settingsFor(choice).message).toBeUndefined()
    expect(estimateDownload(film, choice)).toBe(best.estimatedBytes)
  })

  it('takes sound that fits into WebM and MOV', () => {
    const webm = { kind: 'resolution', resolution: 1080, container: 'webm' } as const
    expect(streams({ ...webm, picture: { codec: 'vp9' } })).toContain(
      `bv*[format_id='${idOf(1080, 'vp9')}']+ba[acodec~='^(opus|vorbis)']`,
    )
    const mov = { ...webm, container: 'mov', picture: { codec: 'h264' } } as const
    expect(streams(mov)).toContain("+ba[acodec~='^(mp4a|aac)']")
    expect(settingsFor(mov).args.slice(-4)).toEqual([
      ...['--merge-output-format', 'mov', '--remux-video', 'mov'],
    ])
  })

  it('uses another file type rather than converting, and says so', () => {
    expect(settingsFor({ kind: 'best', container: 'webm' }, onlyH264)).toMatchObject({
      container: 'mkv',
      lacksPicture: true,
      message: 'It does not fit into a WebM file, so Grabmux will save it as MKV.',
    })
    const mov = { kind: 'best', container: 'mov', picture: { codec: 'vp9' } } as const
    expect(settingsFor(mov)).toMatchObject({ container: 'mp4', lacksPicture: true })
  })

  it('uses the nearest version for a wish that cannot be met, and says so', () => {
    const choice = { kind: 'best', container: 'mp4', picture: { codec: 'av1' } } as const
    expect(settingsFor(choice, onlyH264)).toMatchObject({
      container: 'mp4',
      lacksPicture: true,
      message: 'This video has no version with AV1.',
    })
  })
})

describe('settings for a largest size', () => {
  const smallSound = '249'
  const limited = (choice: QualityChoice, details = film) =>
    downloadSettings(choice, [], {
      ...{ isInside: false, isCertain: true, smallSound },
      versions: listVersions(details),
    })
  const formats = ({ args }: { args: string[] }) => args[args.indexOf('-f') + 1]

  it('names the best picture that fits with its sound', () => {
    const choice = { kind: 'best', container: 'mp4', maxMb: 150 } as const
    const settings = limited(choice)
    expect(formats(settings)).toMatch(/^bv\*\[format_id='399'\]\+ba\//)
    expect(settings).toMatchObject({ container: 'mp4', maxMb: 150, message: undefined })
    expect(estimateDownload(film, choice)).toBe(119_000_000)
  })

  it('says nothing about a resolution that the limit left out', () => {
    const choice = { kind: 'resolution', resolution: 2160, maxMb: 150 } as const
    expect(limited(choice).message).toBeUndefined()
  })

  it('takes H.264 and AAC for Plays anywhere', () => {
    const choice = { kind: 'compatible', maxMb: 75 } as const
    expect(formats(limited(choice))).toMatch(
      /^bv\*\[format_id='136'\]\+ba\[acodec~='\^\(mp4a\|aac\)'\]\//,
    )
    expect(estimateDownload(film, choice)).toBe(70_000_000)
  })

  it('takes the smallest version with the smallest sound if none fits, and says so', () => {
    const settings = limited({ kind: 'best', container: 'mkv', maxMb: 5 }, onlyH264)
    expect(formats(settings)).toMatch(/^bv\*\[format_id='135'\]\+ba\[format_id='249'\]\//)
    expect(settings.message).toMatch(/^No version of this video fits into 5 MB\./)
  })

  it('leaves the choice to yt-dlp when no version is described, and promises nothing', () => {
    const choice = { kind: 'best', container: 'mp4', maxMb: 16 } as const
    const settings = downloadSettings(choice, [], { isInside: false, isCertain: true })
    expect(formats(settings)).toBe('bv*+ba/b')
    expect(settings.message).toContain('cannot promise')
  })
})
