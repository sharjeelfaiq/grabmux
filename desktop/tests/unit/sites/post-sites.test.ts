import { expect, it } from 'vitest'
import { parseDetails } from '@shared/backend/video/parse-details'
import { listQualities } from '@shared/backend/video/qualities'
import type { Site } from '../../../../shared/src/facts/sites/sites'
import { sample } from '../samples'

interface Post {
  formats?: object[]
}
const samplesOf = (site: Site) => JSON.parse(sample(`${site}.json`)) as Record<string, Post>
const readValue = (site: Site, value: object) => parseDetails(JSON.stringify(value), site)
function read(site: Site, name = 'one', more: object = {}) {
  const result = readValue(site, { ...samplesOf(site)[name], ...more })
  if (result.status !== 'ok') throw new Error(JSON.stringify(result))
  return result
}
const labelsOf = (result: ReturnType<typeof read>) =>
  listQualities(result.details).map(({ label }) => label)

it.each<[Site, string, string[]]>([
  ['pinterest', 'pinterest:900000001', ['1080p', '720p', '640p', '480p', '360p', '240p']],
  ['snapchat', 'snapchat:W7_RedKiteOverTheHill01', ['540p']],
  ['linkedin', 'linkedin:activity/7000000000000000001', ['720p', '640p', '360p']],
  ['threads', 'threads:DkItEone_01', ['720p']],
  ['bluesky', 'bluesky:kites.example/3kitered00002', ['1080p', '720p', '360p']],
])('names a video of %s by its own link and offers every quality', (site, id, qualities) => {
  const result = read(site)
  expect(result.details.id).toBe(id)
  expect(labelsOf(result)).toEqual(qualities)
})

it('gives a post without a title one that a person would give it', () => {
  // The numbers of comments and the account do not belong to the text.
  const upright = read('linkedin', 'upright')
  expect(upright.details.title).toBe('#kites #wind')
  expect(labelsOf(upright)).toEqual(['540p'])
  const none = { title: 'Pinterest video #900000001', description: null }
  expect(read('pinterest', 'one', none).details.title).toBe('Video on Pinterest')
  const more = { ...none, uploader: 'Kite Club' }
  expect(read('pinterest', 'one', more).details.title).toBe('Video by Kite Club')
  const described = { ...more, description: 'Blue kites\nand red ones' }
  expect(read('pinterest', 'one', described).details.title).toBe('Blue kites')
})

it('names the address that really has the picture of a video on Bluesky', () => {
  const thumbnail = 'https://video.bsky.app/watch/did%3Aplc%3Akite1/kite/thumbnail.jpg'
  const more = { thumbnail, thumbnails: [{ url: thumbnail }] }
  expect(read('bluesky', 'one', more).details.thumbnailUrl).toBe(
    'https://video.cdn.bsky.app/hls/did:plc:kite1/kite/thumbnail.jpg',
  )
})

it('shows the video of a post and the one that it quotes', () => {
  const { post } = read('bluesky', 'quote')
  expect(post?.photos).toBe(0)
  expect(post?.videos.map(({ details }) => [details.id, details.title, details.channel])).toEqual([
    ['bluesky:kites.example/3kitered00001#1', 'One of my favorite kites', 'Kite Club'],
    ['bluesky:kites.example/3kitered00001#2', 'Video by Blue Kites', 'Blue Kites'],
  ])
})

it('shows every video of a post on Threads, and counts its photos', () => {
  const { post } = read('threads', 'many')
  expect(post?.photos).toBe(1)
  expect(post?.videos.map(({ details }) => [details.id, details.title, details.channel])).toEqual([
    ['threads:DkItEmany-1#2', 'Three days of kites', 'Kite Club'],
    ['threads:DkItEmany-1#3', 'Three days of kites', 'Kite Club'],
  ])
})

it('offers no copy that was stretched beyond the original', () => {
  const [first] = read('bluesky', 'quote').post!.videos
  // The original has 360 lines, and Bluesky made a copy with 720 of it.
  expect(listQualities(first!.details).map(({ label }) => label)).toEqual(['360p'])
  expect(first!.infoJson).not.toContain('hls-1240')

  const { formats = [] } = samplesOf('bluesky').one!
  const onlyShape = formats.map((format) =>
    'filesize' in format ? { ...format, width: 16, height: 9 } : format,
  )
  expect(labelsOf(read('bluesky', 'one', { formats: onlyShape }))).toEqual(['720p', '360p'])
})

it('tells a photo and a video of another site apart', () => {
  const pin = samplesOf('pinterest').one!
  const refused = (reason: string) => ({ status: 'not-supported', reason })
  expect(readValue('pinterest', { ...pin, formats: [] })).toEqual(refused('no-video'))
  const other = [{ format_id: '0', ext: 'mp4', url: 'https://video.example.com/kite.mp4' }]
  expect(readValue('pinterest', { ...pin, formats: other })).toEqual(refused('elsewhere'))
  expect(readValue('linkedin', { ...pin, formats: other })).toEqual(refused('elsewhere'))
})
