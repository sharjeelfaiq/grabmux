import { describe, expect, it } from 'vitest'
import { downloadSettings } from '@shared/backend/video/download-settings'
import { parseDetails, type VideoDetails } from '@shared/backend/video/parse-details'
import { soundsOf, usableQuality } from '@shared/backend/video/qualities'
import { estimateDownload } from '@shared/backend/video/estimate-size'
import type { QualityChoice } from '../../../../shared/src/facts/video/quality'

const sound = (format_id: string, filesize: number, more: object) => ({
  ...{ format_id, filesize, ext: 'm4a', vcodec: 'none', acodec: 'mp4a.40.2' },
  ...more,
})
const picture = { format_id: '137', ext: 'mp4', vcodec: 'avc1', acodec: 'none', height: 1080 }
const english = { language: 'en', language_preference: 10, format_note: 'English original, medium' }

function detailsWith(formats: object[]): VideoDetails {
  const read = parseDetails(
    JSON.stringify({ id: 'sounds_0001', title: 'Kites', duration: 10, formats }),
  )
  if (read.status !== 'ok') throw new Error(read.status)
  return read.details
}
const several = detailsWith([
  { ...picture, filesize: 1000 },
  sound('140-0', 90, {
    language: 'de',
    language_preference: -1,
    format_note: 'German dubbed-auto',
  }),
  sound('140-1', 80, { language: 'fr', language_preference: -1, format_note: 'French, medium' }),
  sound('140-2', 70, { ...english, language: 'en-desc', language_preference: -10 }),
  sound('140-3', 100, english),
])
const one = detailsWith([{ ...picture, filesize: 1000 }, sound('140', 100, {})])

const settingsFor = (choice: QualityChoice, details = several) =>
  downloadSettings(choice, [1080], {
    ...{ isInside: false, isCertain: true },
    tracks: soundsOf(details),
  })
const streams = (choice: QualityChoice, details = several) => {
  const { args } = settingsFor(choice, details)
  return args[args.indexOf('-f') + 1]
}

describe('a video with several languages', () => {
  it('lists the original first and says what the others are', () => {
    expect(soundsOf(several)).toEqual([
      { id: 'en', name: 'English', kind: 'original', estimatedBytes: 100 },
      { id: 'en-desc', name: 'English', kind: 'described', estimatedBytes: 70 },
      { id: 'fr', name: 'French', kind: 'dubbed', estimatedBytes: 80 },
      { id: 'de', name: 'German', kind: 'machine', estimatedBytes: 90 },
    ])
    expect(soundsOf(one)).toEqual([])
  })

  it('leaves the choice to yt-dlp at first, and names the original in the file', () => {
    const settings = settingsFor({ kind: 'best' })
    expect(streams({ kind: 'best' })).toBe('bv*+ba/b')
    expect(settings.sounds?.map(({ id }) => id)).toEqual(['en'])
    expect(settings.message).toBeUndefined()
  })

  it('takes one other language', () => {
    const choice = { kind: 'best' as const, sounds: ['de'] }
    expect(streams(choice)).toBe('bv+ba[language=de]/b[language=de]/bv*+ba/b')
    expect(settingsFor(choice).args).not.toContain('--audio-multistreams')
    expect(estimateDownload(several, choice)).toBe(1090)
  })

  it('takes several for one file, the first one first', () => {
    const choice = { kind: 'compatible' as const, sounds: ['fr', 'en'] }
    expect(streams(choice)).toBe('bv+ba[language=fr]+ba[language=en]/b[language=fr]/bv*+ba/b')
    expect(settingsFor(choice).args).toContain('--audio-multistreams')
    expect(settingsFor(choice).sounds?.map(({ id }) => id)).toEqual(['fr', 'en'])
    expect(estimateDownload(several, choice)).toBe(1180)
  })

  it('takes one language for a file with only sound', () => {
    expect(streams({ kind: 'audio', sounds: ['de', 'fr'] })).toBe('ba[language=de]/ba')
    expect(streams({ kind: 'audio', format: 'm4a', sounds: ['fr'] })).toBe(
      'ba[ext=m4a][acodec^=mp4a][language=fr]/ba[ext=m4a][acodec^=mp4a]',
    )
    expect(estimateDownload(several, { kind: 'audio', sounds: ['de', 'fr'] })).toBe(90)
  })

  it('uses the usual sound for a missing language and says so', () => {
    const missing = settingsFor({ kind: 'best', sounds: ['ja'] }, one)
    expect(missing).toMatchObject({
      lacksSound: true,
      message: 'This video has no Japanese sound. Grabmux will save it with its usual sound.',
    })
    expect(missing.args.slice(0, 2)).toEqual(['-f', 'bv*+ba/b'])
    expect(settingsFor({ kind: 'best', sounds: ['ja', 'de'] })).toMatchObject({
      lacksSound: true,
      message: 'This video has no Japanese sound. Grabmux will save the other languages.',
    })
  })

  it('keeps the wish when a video of a list gets another quality', () => {
    const choice = { kind: 'resolution', resolution: 2160, sounds: ['de'] } as const
    expect(usableQuality({ ...choice, sounds: ['de'] }, several, 'mp4')).toMatchObject({
      resolution: 1080,
      sounds: ['de'],
    })
    const onlySound = detailsWith([sound('140', 100, {})])
    expect(usableQuality({ kind: 'best', sounds: ['de'] }, onlySound, 'mp4')).toEqual({
      kind: 'audio',
      sounds: ['de'],
    })
  })
})
