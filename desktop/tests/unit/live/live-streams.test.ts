import { describe, expect, it } from 'vitest'
import { videoForPage } from '@shared/backend/video/video-for-page'
import { classifyFailure } from '@shared/backend/downloads/classify-failure'
import { parseDetails } from '@shared/backend/video/parse-details'
import { recordingLimitSchema } from '@shared/facts/live/recording-limit'
import type { Site } from '@shared/facts/sites/sites'
import { qualityChoiceSchema, withOwnPieces } from '@shared/facts/video/quality'

const picture = (format_id: string, protocol = 'm3u8_native', more = {}) => ({
  ...{ format_id, protocol, url: `https://cdn.example/${format_id}`, ext: 'mp4', tbr: 4000 },
  ...{ vcodec: 'avc1.64002a', acodec: 'mp4a.40.2', width: 1920, height: 1080, fps: 30 },
  ...more,
})
const read = (site: Site, change: Record<string, unknown>) =>
  parseDetails(
    JSON.stringify({
      ...{ id: 'localvid_01', title: 'Kites, live 2026-12-26 10:15', extractor: site },
      ...{ duration: 12, is_live: true, live_status: 'is_live', formats: [picture('hls')] },
      ...change,
    }),
    site,
  )

describe('a stream that is still running', () => {
  it.each([
    ['twitch', 'https://www.twitch.tv/KiteClub', 'twitch:kiteclub/live'],
    ['kick', 'https://kick.com/kiteclub', 'kick:kiteclub/live'],
    ['tiktok', 'https://www.tiktok.com/@maker/live', 'tiktok:@maker/live'],
    ['youtube', 'https://www.youtube.com/watch?v=localvid_01', 'localvid_01'],
  ] as const)('has on %s the name that its link has', (site, webpage_url, id) => {
    const result = read(site, { webpage_url })
    expect(result).toMatchObject({
      status: 'ok',
      details: { id, isLive: true, durationSeconds: null, subtitles: [], chapters: [] },
    })
  })

  it('has its real title on Twitch, with the time that tells recordings apart', () => {
    const webpage_url = 'https://www.twitch.tv/kiteclub'
    const title = 'kiteclub (live) 2026-12-26 10:15'
    expect(
      read('twitch', { webpage_url, title, description: ' Red  kites\nall day ' }),
    ).toMatchObject({ details: { title: 'Red kites all day 2026-12-26 10:15' } })
  })

  it('offers only what can be recorded piece by piece, with the size of an hour', () => {
    const formats = [picture('hls', 'm3u8_native', { height: 720 }), picture('flv', 'https')]
    const result = read('youtube', { formats })
    if (result.status !== 'ok') throw new Error(result.status)
    const video = videoForPage(result.details, false)
    expect(video).toMatchObject({ isLive: true, durationSeconds: null })
    expect(video.qualities).toEqual([
      { resolution: 720, label: '720p', estimatedBytes: (4_000_000 * 3600) / 8 },
    ])
  })

  it('is refused where nobody tried it, and where nothing can be recorded', () => {
    const refused = { status: 'not-supported', reason: 'live' }
    expect(read('vimeo', {})).toEqual(refused)
    expect(read('youtube', { formats: [picture('flv', 'https')] })).toEqual(refused)
  })
})

describe('a stream that has just ended', () => {
  const ended = { is_live: false, live_status: 'post_live' }
  const part = picture('140', 'https', { format_note: 'medium (Last 2 hours)' })

  it('is saved like a video if the site has all of it', () => {
    const result = read('youtube', { ...ended, formats: [part, picture('22', 'https')] })
    if (result.status !== 'ok') throw new Error(result.status)
    expect(result.details.formats.map(({ format_id }) => format_id)).toEqual(['22'])
    expect(result.details.isLive).toBeUndefined()
    expect(result.details.durationSeconds).toBe(12)
  })

  it('is refused while only its last hours are there', () => {
    expect(read('youtube', { ...ended, formats: [part] })).toEqual({
      status: 'not-supported',
      reason: 'live',
    })
  })
})

it.each([
  'ERROR: [twitch:stream] kiteclub: The channel is not currently live',
  'ERROR: [youtube:tab] @kiteclub: The channel is not currently live',
])('says that a channel is not live: %s', (output) => {
  expect(classifyFailure(output)).toBe('not-live')
})

it('knows only limits that make sense, and forgets them with the video', () => {
  for (const wrong of [{ minutes: 0 }, { minutes: 5000 }, { megabytes: 1.5 }, {}]) {
    expect(recordingLimitSchema.safeParse(wrong).success).toBe(false)
  }
  const limited = { kind: 'best', limit: { minutes: 60 } } as const
  expect(qualityChoiceSchema.parse(limited)).toEqual(limited)
  expect(withOwnPieces(limited, {})).toEqual({ kind: 'best' })
})
