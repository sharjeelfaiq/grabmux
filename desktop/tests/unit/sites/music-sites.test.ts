import { expect, it } from 'vitest'
import { downloadSettings } from '@shared/backend/video/download-settings'
import { parseDetails } from '@shared/backend/video/parse-details'
import { bestAudio, soundOf, usableQuality } from '@shared/backend/video/qualities'
import { hasVideo } from '@shared/backend/video/site-formats'
import { explain, FAILURES } from '@shared/facts/problems/failures'
import { roughSize } from '@shared/facts/lists/list-size'
import { inWordsOf } from '@shared/common/count-videos'
import type { Site } from '../../../../shared/src/facts/sites/sites'
import { sample } from '../samples'

interface Track {
  formats?: { format_id: string }[]
}
const samplesOf = (site: Site) => JSON.parse(sample(`${site}.json`)) as Record<string, Track>
const readValue = (site: Site, value: object) => parseDetails(JSON.stringify(value), site)
function read(site: Site, name = 'one', more: object = {}) {
  const result = readValue(site, { ...samplesOf(site)[name], ...more })
  if (result.status !== 'ok') throw new Error(JSON.stringify(result))
  return result
}
const formatsOf = (result: ReturnType<typeof read>) =>
  result.details.formats.map(({ format_id }) => format_id)

it.each<[Site, string, object, string[]]>([
  [
    'soundcloud',
    'one',
    { id: 'soundcloud:kite-club/red-kites', title: 'Red kites', channel: 'Kite Club' },
    ['hls_aac_160k'],
  ],
  [
    'bandcamp',
    'plain',
    { id: 'bandcamp:kiteclub/blue-kites', title: 'Blue kites', channel: 'Kite Club' },
    ['mp3-128'],
  ],
  [
    'mixcloud',
    'one',
    // Those who can be heard in a mix did not make it.
    { id: 'mixcloud:KiteClub/red-kites-1', title: 'Red kites, part 1', channel: 'Kite Club' },
    ['http'],
  ],
])('reads a track of %s with only the best sound', (site, name, facts, formats) => {
  const result = read(site, name)
  expect(result.details).toMatchObject(facts)
  expect(result.details.formats.some(hasVideo)).toBe(false)
  expect(formatsOf(result)).toEqual(formats)
  expect(result.details.coverUrls[0]).toMatch(/^https:/)
})

it('takes the lossless file of a track that is given away, once', () => {
  const { details } = read('bandcamp')
  expect(formatsOf(read('bandcamp'))).toEqual([
    'mp3-128',
    'mp3-v0',
    'mp3-320',
    'aac-hi',
    'vorbis',
    'flac',
  ])
  expect(bestAudio(details)?.estimatedBytes).toBe(41_100_000)
  expect(bestAudio(details, 'm4a')?.estimatedBytes).toBe(5_200_000)
})

it('saves the sound as it is, whatever was chosen for videos', () => {
  for (const site of ['soundcloud', 'bandcamp', 'mixcloud'] as const) {
    const { details } = read(site)
    for (const choice of [{ kind: 'best' }, { kind: 'compatible' }] as const) {
      const quality = usableQuality(choice, details, 'mp4')
      expect(quality).toEqual({ kind: 'audio' })
      expect(downloadSettings(quality, [], soundOf(details))).toMatchObject({
        args: ['-f', 'ba'],
        container: null,
        expects: { video: false, audio: true },
      })
    }
  }
})

it('does not take a short part for the whole track', () => {
  const refused = { status: 'not-supported', reason: 'preview' }
  expect(readValue('soundcloud', samplesOf('soundcloud').preview!)).toEqual(refused)
  // Beside the whole track, the part is only left out.
  const { one, preview } = samplesOf('soundcloud')
  const both = { formats: [...preview!.formats!, ...one!.formats!] }
  expect(formatsOf(read('soundcloud', 'one', both))).toEqual(['hls_aac_160k'])
})

it('prefers the file that an artist uploaded and gives away', () => {
  const original = {
    ...{
      format_id: 'download',
      ext: 'wav',
      vcodec: 'none',
      url: 'https://cf-media.sndcdn.com/kite',
    },
  }
  const { one } = samplesOf('soundcloud')
  const result = read('soundcloud', 'one', { formats: [...one!.formats!, original] })
  expect(formatsOf(result)).toEqual(['download'])
})

it('names the list to which a short link led', () => {
  const set = { _type: 'playlist', extractor_key: 'SoundcloudSet', id: '1', entries: [] }
  const link = 'https://soundcloud.com/kite-club/sets/hills'
  expect(readValue('soundcloud', { ...set, webpage_url: `${link}?si=abc` })).toEqual({
    status: 'not-supported',
    reason: 'elsewhere',
    list: link,
  })
})

it('speaks of tracks where there are no videos', () => {
  expect(explain('preview', 'soundcloud').title).toBe(
    'SoundCloud plays only a short part of this track',
  )
  expect(explain('purchase', 'bandcamp').title).toBe('This track has to be paid for')
  expect(explain('private', 'mixcloud').message).toContain('can hear it')
  for (const { title, message } of Object.values(FAILURES)) {
    expect(inWordsOf('soundcloud', `${title} ${message}`)).not.toMatch(/\bvideos?\b/i)
    expect(inWordsOf('youtube', title)).toBe(title)
  }
})

it('estimates a list of tracks by their sound', () => {
  expect(roughSize([600, 600], { kind: 'audio' })).toBe(19_500_000)
})
