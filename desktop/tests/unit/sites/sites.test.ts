import { describe, expect, it } from 'vitest'
import { downloadSettings } from '@shared/backend/video/download-settings'
import { parseDetails, type DetailsResult } from '@shared/backend/video/parse-details'
import {
  bestAudio,
  listCompatible,
  listQualities,
  soundOf,
  usableQuality,
} from '@shared/backend/video/qualities'
import { videoForPage } from '@shared/backend/video/video-for-page'
import { hidePrivateText } from '@shared/backend/common/private-text'
import type { Site } from '../../../../shared/src/facts/sites/sites'
import { checkVideoLink, linkTo } from '../../../../shared/src/facts/sites/video-link'
import {
  explain,
  failureMessage,
  FAILURES,
  type FailureKind,
} from '../../../../shared/src/facts/problems/failures'
import { sample } from '../samples'

const read = (name: string, site: Site) => {
  const result = parseDetails(sample(`${name}.json`), site)
  if (result.status !== 'ok') throw new Error(JSON.stringify(result))
  const { formats } = JSON.parse(result.infoJson) as { formats: { format_id: string }[] }
  return { ...result, sent: formats.map(({ format_id }) => format_id) }
}
const labels = (name: string, site: Site) =>
  listQualities(read(name, site).details).map(({ label }) => label)

describe('TikTok', () => {
  it('offers the real resolutions, and never the form that no player opens', () => {
    const { details, sent } = read('tiktok', 'tiktok')
    expect(details).toMatchObject({
      id: 'tiktok:7300000000000000001',
      title: 'A made-up video about a kite #kite',
      channel: 'The Maker',
      durationSeconds: 16,
    })
    expect(labels('tiktok', 'tiktok')).toEqual(['1080p', '720p', '576p'])
    expect(listCompatible(details)[0]).toMatchObject({ label: '576p', estimatedBytes: 2_200_000 })
    // yt-dlp cannot choose them either. The music alone is not the sound of the video.
    expect(sent).not.toContain('bytevc2_1080p_900000')
    expect(sent).not.toContain('audio')
  })

  it('takes the sound out of the video', () => {
    const { details } = read('tiktok', 'tiktok')
    expect(bestAudio(details)).toEqual({ estimatedBytes: null })
    expect(bestAudio(details, 'm4a')).toEqual({ estimatedBytes: null })
    const settings = downloadSettings({ kind: 'audio' }, [], soundOf(details))
    expect(settings).toMatchObject({ container: null, expects: { video: false, audio: true } })
    expect(settings.args).toContain('--extract-audio')
    expect(settings.args.join(' ')).not.toMatch(/audio-format|recode/)
  })

  it('offers only the sound of a post with photos', () => {
    const { details } = read('tiktok-photos', 'tiktok')
    expect(videoForPage(details, false)).toMatchObject({
      hasPicture: false,
      qualities: [],
      compatible: null,
      audio: { estimatedBytes: null },
    })
    expect(usableQuality({ kind: 'best' }, details, 'mp4')).toEqual({ kind: 'audio' })
  })
})

describe('Facebook', () => {
  it('offers the resolutions, and the sound alone', () => {
    const { details, sent } = read('facebook', 'facebook')
    expect(details).toMatchObject({ id: 'facebook:900000000000001' })
    expect(labels('facebook', 'facebook')).toEqual(['1080p', '720p'])
    expect(bestAudio(details)?.estimatedBytes).toBeGreaterThan(100_000)
    expect(sent).toHaveLength(5)
  })

  it('says "unknown" when there is no resolution, and does not call a silent video broken', () => {
    const { details } = read('facebook-plain', 'facebook')
    expect(videoForPage(details, false)).toMatchObject({
      hasPicture: true,
      qualities: [],
      compatible: null,
      audio: { estimatedBytes: null },
      audioM4a: null,
    })
    const sound = soundOf(details)
    expect(downloadSettings({ kind: 'best' }, [], sound).expects).toEqual({
      video: true,
      audio: false,
    })
  })
})

describe('Instagram', () => {
  it('offers the resolutions and takes a small picture for the lists', () => {
    const { details } = read('instagram', 'instagram')
    expect(details.id).toBe('instagram:CKitePost01')
    expect(details.thumbnailUrl).toBe('https://scontent.example-cdn.com/ig320.jpg')
    expect(labels('instagram', 'instagram')).toEqual(['1080p', '720p'])
  })

  it('lists all videos of a post, and counts its photos', () => {
    const result = parseDetails(sample('instagram-post.json'), 'instagram')
    if (result.status !== 'ok') throw new Error(result.status)
    const { videos, photos } = result.post!
    expect(photos).toBe(1)
    const names = ['instagram:CKitePost02#2', 'instagram:CKitePost02#3']
    expect(videos.map(({ details }) => details.id)).toEqual(names)
    expect(result.details).toEqual(videos[0]!.details)
    for (const { infoJson } of videos) {
      expect((JSON.parse(infoJson) as { formats: object[] }).formats.length).toBeGreaterThan(0)
    }
    expect(linkTo(names[1]!)).toBe(linkTo('instagram:CKitePost02'))
  })

  it('shows a post with one video as before, and says that it has photos', () => {
    const post = JSON.parse(sample('instagram-post.json')) as { entries: object[] }
    const parts = (from: number, to: number) =>
      parseDetails(JSON.stringify({ ...post, entries: post.entries.slice(from, to) }), 'instagram')
    const details = { id: 'instagram:CKitePost02', title: 'Video by kites' }
    expect(parts(0, 2)).toMatchObject({ details, post: { photos: 1, videos: [{ details }] } })
    expect(parts(1, 2)).toMatchObject({ details })
    expect(parts(1, 2)).not.toHaveProperty('post')
  })

  it('says that a post with photos has no video', () => {
    const post = JSON.parse(sample('instagram-post.json')) as { entries: object[] }
    const photos = JSON.stringify({ ...post, entries: post.entries.slice(0, 1) })
    const none = { status: 'not-supported', reason: 'no-video' }
    expect(parseDetails(photos, 'instagram')).toEqual(none)
    const photo = JSON.stringify({ id: 'CKitePart01', title: 'Video by kites', formats: [] })
    expect(parseDetails(photo, 'instagram')).toEqual(none)
  })
})

const samplesOf = (site: Site) =>
  JSON.parse(sample(`${site}.json`)) as Record<string, { formats: { url: string }[] }>
const readPost = (site: Site, name: string) =>
  parseDetails(JSON.stringify(samplesOf(site)[name]), site)
const refused = (reason: string) => ({ status: 'not-supported', reason })

describe('X', () => {
  it('names a video by its post, with the text of the post', () => {
    const result = readPost('x', 'one')
    if (result.status !== 'ok') throw new Error(result.status)
    const { details, infoJson } = result
    expect(details).toMatchObject({
      id: 'x:1900000000000000001',
      title: 'A red kite over the hill',
      channel: 'Kite Club',
      publishedOn: '2026-12-24',
      thumbnailUrl:
        'https://pbs.twimg.com/amplify_video_thumb/1800000000000000001/img/kite.jpg?name=small',
    })
    expect(listQualities(details).map(({ label }) => label)).toEqual(['1080p', '720p', '360p'])
    // Its sound can be saved as it is. X names no codec for it.
    expect(bestAudio(details, 'm4a')).toEqual({ estimatedBytes: 256_000 })
    const { formats } = JSON.parse(infoJson) as { formats: { format_id: string; ext: string }[] }
    expect(formats.find(({ format_id }) => format_id.startsWith('hls-audio-128'))?.ext).toBe('m4a')
    expect(readPost('x', 'no text')).toMatchObject({ details: { title: 'Video by Kite Club' } })
  })

  it('lists all videos of a post', () => {
    const result = readPost('x', 'several')
    const ids = result.status === 'ok' && result.post?.videos.map(({ details }) => details.id)
    expect(ids).toEqual(['x:1900000000000000001#1', 'x:1900000000000000001#2'])
    expect(result).toMatchObject({ details: { title: 'Three kites' } })
  })

  it('tells a post without a video from one that is gone', () => {
    expect(readPost('x', 'text')).toEqual(refused('no-video'))
    expect(readPost('x', 'deleted')).toEqual(refused('unavailable'))
  })
})

describe('Reddit', () => {
  it('names a video by its post, and has picture and sound to join', () => {
    const result = readPost('reddit', 'one')
    if (result.status !== 'ok') throw new Error(result.status)
    const { details } = result
    expect(details).toMatchObject({ id: 'reddit:1kite01', channel: 'kite_maker' })
    // The whole title, which yt-dlp cuts.
    expect(details.title).toMatch(/longer than any before$/)
    expect(listQualities(details).map(({ label }) => label)).toEqual(['720p', '360p'])
    expect(soundOf(details)).toEqual({ isInside: false, isCertain: true })
    expect(bestAudio(details, 'm4a')).not.toBeNull()
  })

  it('knows a silent video, several of them, and photos', () => {
    const silent = readPost('reddit', 'silent')
    if (silent.status !== 'ok') throw new Error(silent.status)
    expect(soundOf(silent.details).isCertain).toBe(false)
    expect(bestAudio(silent.details)).toBeNull()
    const ids = ['reddit:1kite01#1', 'reddit:1kite01#2']
    const several = readPost('reddit', 'several')
    expect(several).toMatchObject({ post: { videos: ids.map((id) => ({ details: { id } })) } })
    expect(readPost('reddit', 'photo')).toEqual(refused('no-video'))
  })

  it('leaves a video that is on another site to that site', () => {
    const linked = structuredClone(samplesOf('reddit').one!)
    for (const format of linked.formats) format.url = 'https://redd.it.example.com/video.mp4'
    expect(parseDetails(JSON.stringify(linked), 'reddit')).toEqual(refused('elsewhere'))
  })
})

it('names the site of the video in every message', () => {
  for (const kind of Object.keys(FAILURES) as FailureKind[]) {
    const { title, message } = explain(kind, 'tiktok')
    expect(`${title} ${message}`).not.toContain('YouTube')
  }
  expect(failureMessage({ kind: 'removed', site: 'facebook', log: null })).toContain('on Facebook')
  expect(explain('removed').message).toContain('on YouTube')
})

it('hides the stream addresses of every site in logs', () => {
  for (const host of [
    'rr1---sn-abc.googlevideo.com',
    'v16-webapp-prime.tiktok.com',
    'v19.tiktokcdn-us.com',
    'video-fra3-1.xx.fbcdn.net',
    'scontent.cdninstagram.com',
    'video.twimg.com',
    'v.redd.it',
  ]) {
    expect(hidePrivateText(`GET https://${host}/a/b?ip=1.2.3.4 now`)).toBe(
      `GET https://${host}/... now`,
    )
  }
})

describe('stories of Instagram', () => {
  const samples = JSON.parse(sample('instagram-stories.json')) as Record<string, unknown>
  const readStory = (name: string) => parseDetails(JSON.stringify(samples[name]), 'instagram')
  const idsIn = (result: DetailsResult) =>
    result.status === 'ok' ? result.post?.videos.map(({ details }) => details.id) : undefined

  it('names each video and photo so that its link opens it again', () => {
    const result = readStory('story')
    const ids = ['801', '802', '803'].map((end) => `instagram:stories/kites/3570766765028588${end}`)
    expect(result).toMatchObject({ isPublic: true, post: { photos: 0 } })
    expect(idsIn(result)).toEqual(ids)
    expect(checkVideoLink(linkTo(ids[2]!))).toMatchObject({ ok: true, id: ids[2] })
    expect(readStory('one')).toMatchObject({ isPublic: true, details: { id: ids[2] } })
    expect(readStory('one photo')).toMatchObject({ isPublic: true, details: { id: ids[1] } })
  })

  it('leaves out what a highlight has for close friends only', () => {
    const result = readStory('highlight')
    const id = 'instagram:stories/highlights/18090946048123978#3570766765028588801'
    expect(result).toMatchObject({ isPublic: true, details: { id }, post: { photos: 0 } })
    expect(idsIn(result)).toEqual([id, id.replace(/1$/, '2')])
    expect(linkTo(id)).toBe('https://www.instagram.com/stories/highlights/18090946048123978/')
  })

  it('leaves out a photo for close friends too', () => {
    const photo = structuredClone(samples['one photo']) as { availability: string }
    photo.availability = 'private'
    const none = { status: 'not-supported', reason: 'private' }
    expect(parseDetails(JSON.stringify(photo), 'instagram')).toEqual(none)
    const story = structuredClone(samples.story) as { entries: { availability: string }[] }
    story.entries[1]!.availability = 'private'
    const result = parseDetails(JSON.stringify(story), 'instagram')
    expect(idsIn(result)?.some((id) => id.endsWith('802'))).toBe(false)
  })

  it('refuses a private account, and one about which Instagram says nothing', () => {
    expect(readStory('private')).toEqual({ status: 'not-supported', reason: 'private' })
    const silent = structuredClone(samples.story) as { entries: { availability?: string }[] }
    for (const entry of silent.entries) delete entry.availability
    expect(parseDetails(JSON.stringify(silent), 'instagram')).toMatchObject({ isPublic: false })
  })

  it('takes a photo in the largest size, also when a story has nothing else', () => {
    const photo = {
      isPhoto: true,
      title: 'Photo by kites',
      coverUrls: ['https://scontent.example-cdn.com/story2.jpg'],
      thumbnailUrl: 'https://scontent.example-cdn.com/story2-small.jpg',
      formats: [],
    }
    expect(readStory('one photo')).toMatchObject({ details: photo })
    const result = readStory('only photos')
    expect(result).toMatchObject({ isPublic: true, details: photo })
    if (result.status !== 'ok') throw new Error(result.status)
    expect(videoForPage(result.details, true)).toMatchObject({ isPhoto: true, qualities: [] })
    // Whatever was chosen for the videos beside it.
    for (const kind of ['best', 'audio', 'compatible'] as const) {
      expect(usableQuality({ kind }, result.details, 'mp4')).toEqual({ kind: 'photo' })
    }
    expect(readStory('photo')).toEqual({ status: 'not-supported', reason: 'no-video' })
  })
})
