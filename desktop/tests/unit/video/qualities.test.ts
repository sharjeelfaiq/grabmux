import { describe, expect, it } from 'vitest'
import { videoForPage } from '@shared/backend/video/video-for-page'
import { bestAudio, listQualities, usableQuality } from '@shared/backend/video/qualities'
import { estimateSpaceNeeded } from '@shared/backend/video/estimate-size'
import { estimateAudioBytes } from '@shared/backend/video/qualities'
import type { QualityChoice } from '../../../../shared/src/facts/video/quality'
import { sampleDetails } from '../samples'

const list = (name: string) => listQualities(sampleDetails(name))

describe('listQualities', () => {
  it('lists a 4K video from the highest resolution down', () => {
    expect(list('4k')).toEqual([
      { resolution: 2160, label: '2160p', estimatedBytes: 709_000_000 },
      { resolution: 1440, label: '1440p', estimatedBytes: 409_000_000 },
      { resolution: 1080, label: '1080p', estimatedBytes: 119_000_000 },
      { resolution: 720, label: '720p', estimatedBytes: 69_000_000 },
      { resolution: 360, label: '360p', estimatedBytes: 40_000_000 },
    ])
  })

  it('does not offer 1080p or more for an HD-only video', () => {
    expect(list('hd-only').map((quality) => quality.label)).toEqual(['720p', '480p', '360p'])
  })

  it('labels a vertical video by its shorter side', () => {
    expect(list('vertical').map((quality) => quality.label)).toEqual(['1080p', '720p'])
  })

  it('leaves the size unknown when either part is unknown', () => {
    expect(list('missing-size').map((quality) => quality.estimatedBytes)).toEqual([null, null])
    expect(estimateAudioBytes({ ...sampleDetails('missing-size'), formats: [] })).toBeNull()
  })

  it('counts the surround track that yt-dlp prefers over stereo', () => {
    const details = sampleDetails('4k')
    const stereo = details.formats.find((format) => format.format_id === '140')!
    details.formats.push({ ...stereo, format_id: '258', audio_channels: 6, filesize: 29_000_000 })
    expect(estimateAudioBytes(details)).toBe(29_000_000)
  })

  it('estimates from the bitrate when YouTube gives no size', () => {
    const details = sampleDetails('missing-size')
    for (const format of details.formats) format.tbr = 800
    expect(listQualities(details)[0]?.estimatedBytes).toBe(2 * ((800_000 * 90) / 8))
  })
})

describe('usableQuality', () => {
  const use = (choice: QualityChoice, name = '4k') =>
    usableQuality(choice, sampleDetails(name), 'mkv')

  it('keeps a choice that the video has', () => {
    const choice = { kind: 'resolution', resolution: 1080, container: 'mp4' } as const
    expect(use(choice)).toEqual(choice)
    expect(use({ kind: 'audio' })).toEqual({ kind: 'audio' })
    expect(use({ kind: 'compatible' })).toEqual({ kind: 'compatible' })
  })

  it('names the next lower resolution, and the lowest if there is none', () => {
    expect(use({ kind: 'resolution', resolution: 1000 })).toMatchObject({ resolution: 720 })
    expect(use({ kind: 'resolution', resolution: 100 })).toMatchObject({ resolution: 360 })
  })

  it('saves the video if it has no sound', () => {
    const details = sampleDetails('4k')
    const formats = details.formats.filter(({ acodec }) => acodec === 'none')
    expect(usableQuality({ kind: 'audio' }, { ...details, formats }, 'mkv')).toEqual({
      kind: 'best',
      container: 'mkv',
    })
  })
})

describe('MP3 sound', () => {
  const mp3 = { kind: 'audio', format: 'mp3', level: 'normal' } as const

  it('is possible for every video with sound', () => {
    const details = sampleDetails('4k')
    const formats = details.formats.filter(({ ext }) => ext !== 'm4a')
    expect(usableQuality(mp3, { ...details, formats }, 'mp4')).toEqual(mp3)
  })

  it('needs room for the original and the MP3', () => {
    const details = { ...sampleDetails('4k'), durationSeconds: 100 }
    const original = estimateSpaceNeeded(details, { kind: 'audio' })!
    expect(estimateSpaceNeeded(details, mp3)).toBe(original + 2_400_000)
    expect(estimateSpaceNeeded({ ...details, durationSeconds: null }, mp3)).toBeNull()
  })
})

describe('other formats of the sound', () => {
  const details = sampleDetails('4k')

  it('knows which of them the site sends', () => {
    const { opus, aac, flac } = videoForPage(details, false).ownSounds!
    expect(opus).toEqual(bestAudio(details))
    expect(aac).toEqual(bestAudio(details, 'm4a'))
    expect(flac).toBeUndefined()
  })

  it('needs room for the original and the new file', () => {
    const minute = { ...details, durationSeconds: 60 }
    const original = estimateSpaceNeeded(minute, { kind: 'audio' })!
    expect(estimateSpaceNeeded(minute, { kind: 'audio', format: 'wav' })).toBe(
      original + 11_520_000,
    )
  })
})

describe('M4A sound', () => {
  const m4a = { kind: 'audio', format: 'm4a' } as const
  const details = sampleDetails('4k')
  const aac = details.formats.find(({ ext }) => ext === 'm4a')!
  const withoutAac = { ...details, formats: details.formats.filter((format) => format !== aac) }

  it('has the size of the AAC stream', () => {
    const withSize = { ...withoutAac, formats: [...withoutAac.formats, { ...aac, filesize: 7 }] }
    expect(bestAudio(withSize, 'm4a')).toEqual({ estimatedBytes: 7 })
    expect(estimateSpaceNeeded(withSize, m4a)).toBe(7)
    expect(estimateSpaceNeeded(withSize, { kind: 'audio' })).toBe(9_000_000)
  })

  it('is replaced by the original sound when the video has no AAC', () => {
    expect(usableQuality(m4a, details, 'mp4')).toEqual(m4a)
    expect(bestAudio(withoutAac, 'm4a')).toBeNull()
    expect(usableQuality(m4a, withoutAac, 'mp4')).toEqual({ kind: 'audio' })
  })

  it('does not take Dolby sound, which has the same file ending', () => {
    const dolby = { ...withoutAac, formats: [...withoutAac.formats, { ...aac, acodec: 'ec-3' }] }
    expect(bestAudio(dolby, 'm4a')).toBeNull()
  })
})
