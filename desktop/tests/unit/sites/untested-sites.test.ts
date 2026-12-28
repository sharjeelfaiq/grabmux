import { describe, expect, it } from 'vitest'
import { idForName } from '@shared/backend/files/file-name'
import { canFetchParts } from '@shared/backend/parts/cut-part'
import { parseDetails } from '@shared/backend/video/parse-details'
import { knownInError } from '@shared/backend/sites/untested-page'
import { commonArgs } from '@shared/backend/downloads/yt-dlp'
import { FAILURES, explain, type FailureKind } from '@shared/facts/problems/failures'

const SITE = 'films.example'
const NAME = 'other:films.example/kites/red'
const format = (protocol = 'https') => ({
  ...{ format_id: protocol, url: `${protocol}://films.example/a.mp4`, protocol },
  ...{ ext: 'mp4', height: 720, vcodec: 'avc1', acodec: 'mp4a' },
})
const video = (more: object = {}) => ({
  ...{ id: 'a7', title: 'Red kites', extractor_key: 'Generic', formats: [format()] },
  webpage_url: 'https://films.example/kites/red',
  ...more,
})
const read = (value: object) => parseDetails(JSON.stringify(value), SITE, NAME)

describe('a page of a site that nobody tested', () => {
  it('gives its video the name of the link', () => {
    const result = read(video())
    expect(result).toMatchObject({ status: 'ok', details: { id: NAME, title: 'Red kites' } })
    // FFmpeg would open the connections for a part by itself.
    expect(result.status === 'ok' && canFetchParts(result.details)).toBe(false)
  })

  it('offers only what yt-dlp can fetch by itself', () => {
    const formats = ['https', 'rtmp', 'm3u8_native', 'mms', 'websocket_frag'].map(format)
    const result = read(video({ formats }))
    if (result.status !== 'ok') throw new Error(JSON.stringify(result))
    expect(result.details.formats.map(({ format_id }) => format_id)).toEqual([
      'https',
      'm3u8_native',
    ])
  })

  it.each([
    ['private', { availability: 'private' }],
    ['members-only', { availability: 'subscriber_only' }],
    ['purchase', { availability: 'premium_only' }],
    ['age-check', { age_limit: 18 }],
    ['live', { live_status: 'is_live', is_live: true }],
    ['drm', { formats: [{ ...format(), has_drm: true }] }],
  ])('refuses what is %s', (reason, more) => {
    expect(read(video(more))).toMatchObject({ status: 'not-supported', reason })
  })

  it('shows several videos like those of a post, and says when there are more', () => {
    const page = { _type: 'playlist', id: 'kites', title: 'Kites', playlist_count: 14 }
    const result = read({ ...page, entries: [video(), video({ title: 'Blue kites' })] })
    expect(result).toMatchObject({
      status: 'ok',
      post: {
        videos: [{ details: { id: `${NAME}#1` } }, { details: { id: `${NAME}#2` } }],
        ...{ photos: 0, hasMore: true },
      },
    })
    expect(read({ ...page, entries: [video()] })).toMatchObject({ details: { id: NAME } })
  })

  it('hands over a video of a site that Grabmux knows', () => {
    const link = 'https://www.youtube.com/watch?v=aqz-KE-bpKQ'
    const elsewhere = { status: 'not-supported', reason: 'elsewhere', list: link }
    const inside = video({ webpage_url: link })
    expect(read(inside)).toEqual(elsewhere)
    expect(read({ _type: 'playlist', id: 'kites', entries: [inside] })).toEqual(elsewhere)
    expect(knownInError('ERROR: [youtube] aqz-KE-bpKQ: Private video. Sign in')).toBe(link)
    expect(knownInError('ERROR: [generic] Unable to download webpage')).toBeUndefined()
  })
})

it('gives the file a short name from the address', () => {
  expect(idForName(NAME)).toBe('red')
  expect(idForName(`${NAME}/?id=7#3`)).toBe('red-3')
  expect(idForName(`${NAME}.mp4?download=1`)).toBe('red')
  expect(idForName(`other:films.example/${'a'.repeat(200)}`)).toHaveLength(40)
  expect(idForName('other:films.example/?v=5')).toBe('films.example')
  expect(idForName('instagram:stories/kites/1')).toBe('stories-kites-1')
})

it('names the site in every problem, and never YouTube', () => {
  for (const kind of Object.keys(FAILURES) as FailureKind[]) {
    const { title, message } = explain(kind, SITE)
    expect(`${title} ${message}`).not.toContain('YouTube')
  }
  expect(explain('unavailable', SITE).title).toBe('Grabmux found no video on this page')
  expect(explain('refused-site', SITE).title).toBe('Grabmux does not save from films.example')
  expect(explain('age-check', SITE).message).not.toMatch(/sign in to|spare/)
})

it('reads and fetches what can be anywhere under the same eyes', () => {
  const none = { path: 'none.exe', version: '1' }
  const programs = { ytDlp: none, js: none, ffmpeg: none, ffprobe: none }
  const isWatched = (id: string) => commonArgs(programs, id).includes('GrabmuxOnlyPublic')
  // On Bluesky, each account can have a server of its own.
  expect([NAME, 'bluesky:kites.example/3abc', 'x:123', 'aqz-KE-bpKQ'].map(isWatched)).toEqual([
    ...[true, true, false, false],
  ])
  const formats = [{ protocol: 'https' }] as never
  expect(canFetchParts({ id: 'bluesky:kites.example/3abc', formats })).toBe(false)
  expect(canFetchParts({ id: 'x:123', formats })).toBe(true)
})
