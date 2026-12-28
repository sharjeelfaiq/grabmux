import { describe, expect, it } from 'vitest'
import {
  isByDate,
  listBeside,
  namesOfCollection,
  readListLink,
  tabIn,
  tabLink,
} from '@shared/facts/lists/list-link'
import { readPlaces } from '@shared/ui/lists/ticked-range'
import { cleanLink, linkFromAddress, readSeveralLinks } from '@shared/facts/sites/video-link'

const ID = 'PLE-hcHh2ZvPs7zpTCRp9I_XUQaGtDG3YK'
const list = {
  kind: 'playlist',
  id: `playlist:${ID}`,
  url: `https://www.youtube.com/playlist?list=${ID}`,
}
const video = 'https://www.youtube.com/watch?v=aqz-KE-bpKQ'

describe('the link of a playlist', () => {
  it.each([
    list.url,
    `youtube.com/playlist?list=${ID}&si=who-shared-it`,
    ` https://m.youtube.com/playlist?list=${ID} `,
    `https://music.youtube.com/playlist?list=${ID}`,
    `https://www.youtube.com/watch?list=${ID}`,
  ])('is %s', (link) => {
    expect(readListLink(link)).toEqual(list)
    expect(cleanLink(link)).toBe(list.url)
  })

  it.each([
    video,
    `${video}&list=${ID}`,
    // Made for one person, or only for the one who is signed in.
    'https://www.youtube.com/playlist?list=WL',
    'https://www.youtube.com/playlist?list=RDaqz-KE-bpKQ',
    `https://youtube.com.example.org/playlist?list=${ID}`,
    `https://www.youtube.com/playlist?list=${ID}%20--exec`,
    'some words',
  ])('is not %s', (link) => expect(readListLink(link)).toBeUndefined())

  it('can stand in the link of a video', () => {
    expect(listBeside(`${video}&list=${ID}&index=3`)).toEqual(list)
    expect(listBeside(`https://youtu.be/aqz-KE-bpKQ?list=${ID}`)).toEqual(list)
    expect(listBeside(`${video}&list=RDaqz-KE-bpKQ`)).toBeUndefined()
    expect(listBeside(list.url)).toBeUndefined()
    expect(cleanLink(`${video}&list=${ID}&index=3`)).toBe(`${video}&list=${ID}`)
    expect(cleanLink(`${video}&list=RDaqz-KE-bpKQ`)).toBe(video)
  })

  it('opens from other programs, but not together with other links', () => {
    expect(linkFromAddress(`grabmux://open/${encodeURIComponent(list.url)}`)).toBe(list.url)
    const found = readSeveralLinks(`${video}\n${list.url}`)
    expect(found?.links).toEqual([video])
    expect(found?.refused[0]?.message).toContain('Paste it on its own')
  })
})

describe('the link of a channel', () => {
  const name = 'UCLA_DiR1FfKNvjuUpBHmylQ'
  it.each([
    ['https://www.youtube.com/@NASA', '@NASA'],
    ['m.youtube.com/@NASA/featured?si=who-shared-it', '@NASA'],
    ['https://www.youtube.com/@NASA/shorts', '@NASA/shorts'],
    ['https://www.youtube.com/@NASA/streams/', '@NASA/streams'],
    [`https://www.youtube.com/channel/${name}/playlists`, `channel/${name}/playlists`],
    ['https://www.youtube.com/c/NASAgov/videos', 'c/NASAgov/videos'],
    ['https://www.youtube.com/user/NASAtelevision', 'user/NASAtelevision'],
    ['https://www.youtube.com/@\u30ab\u30a4\u30c8', '@%E3%82%AB%E3%82%A4%E3%83%88'],
  ])('is %s', (link, path) => {
    const found = readListLink(link)
    expect(found).toMatchObject({ kind: 'channel', url: `https://www.youtube.com/${path}` })
    // The clean link means the same.
    expect(readListLink(found!.url)).toEqual(found)
    expect(cleanLink(link)).toBe(found!.url)
  })

  it.each([
    'https://www.youtube.com/@',
    'https://www.youtube.com/@a%2F..%2Fb',
    'https://www.youtube.com/@NASA%20--exec',
    'https://www.youtube.com/@%E3%82',
    'https://www.youtube.com/channel/NASA',
    'https://www.youtube.com/feed/subscriptions',
    'https://youtu.be/@NASA',
  ])('is not %s', (link) => expect(readListLink(link)?.kind).toBeUndefined())

  it('leads to each part of the channel', () => {
    const channel = readListLink('https://www.youtube.com/@NASA/shorts')!
    expect(tabIn(channel)).toBe('shorts')
    expect(tabLink(channel, 'videos')).toBe('https://www.youtube.com/@NASA/videos')
    expect(tabLink(channel)).toBe('https://www.youtube.com/@NASA')
    expect(tabIn(readListLink('https://www.youtube.com/@shorts')!)).toBeUndefined()
  })

  it('goes on its own', () => {
    const found = readSeveralLinks(`${video}\nhttps://www.youtube.com/@NASA`)
    expect(found?.refused[0]?.message).toBe('This link opens a channel. Paste it on its own.')
  })
})

describe('a list on TikTok', () => {
  it.each([
    'https://www.tiktok.com/@kites.of_1',
    'tiktok.com/@kites.of_1/?lang=en&_r=1',
    'https://m.tiktok.com/%40kites.of_1',
  ])('is the profile %s', (link) => {
    const url = 'https://www.tiktok.com/@kites.of_1'
    const profile = { kind: 'profile', id: 'tiktok:@kites.of_1', url }
    expect(readListLink(link)).toEqual(profile)
    expect(cleanLink(link)).toBe(url)
    expect(isByDate('profile')).toBe(true)
  })

  it('is a collection with its owner and name', () => {
    const url = 'https://www.tiktok.com/@kites/collection/Red%20ones%2F2-7300000000000000009'
    const found = readListLink(`${url}?is_from_webapp=1`)!
    expect(found).toEqual({ kind: 'collection', id: 'tiktok:collection/7300000000000000009', url })
    expect(namesOfCollection(found)).toEqual({ owner: '@kites', title: 'Red ones/2' })
    expect(tabIn(found)).toBeUndefined()
  })

  it.each([
    'https://www.tiktok.com/@kites/liked',
    'https://www.tiktok.com/@kites/collection/Red',
    'https://www.tiktok.com/@kites/collection/Red-7300000000000000009/more',
    'https://www.tiktok.com/@--exec%20calc',
    'https://www.tiktok.com/tag/kites',
    'https://vm.tiktok.com/@kites',
    'https://www.tiktok.com.example.org/@kites',
  ])('is not %s', (link) => expect(readListLink(link)).toBeUndefined())
})

describe('a list on Vimeo or Dailymotion', () => {
  const showcase = ['collection', 'vimeo:showcase/8000001', 'https://vimeo.com/showcase/8000001']
  const streamer = [
    'profile',
    'twitch:kiteclub',
    'https://www.twitch.tv/kiteclub/videos?filter=all&sort=time',
  ]
  const clips = [
    'collection',
    'twitch:kiteclub/clips',
    'https://www.twitch.tv/kiteclub/clips?range=all',
  ]
  const person = ['profile', 'dailymotion:kites', 'https://www.dailymotion.com/user/kites']
  it.each([
    ['https://vimeo.com/kites', 'profile', 'vimeo:kites', 'https://vimeo.com/kites/videos'],
    [
      'vimeo.com/kites/videos?sort=date',
      'profile',
      'vimeo:kites',
      'https://vimeo.com/kites/videos',
    ],
    ['https://vimeo.com/album/8000001', ...showcase],
    ['https://vimeo.com/showcase/8000001?share=copy', ...showcase],
    [
      'https://vimeo.com/channels/staffpicks/videos',
      'collection',
      'vimeo:channels/staffpicks',
      'https://vimeo.com/channels/staffpicks',
    ],
    [
      'https://www.dailymotion.com/playlist/x7kite_red-kites/1',
      'playlist',
      'dailymotion:playlist/x7kite',
      'https://www.dailymotion.com/playlist/x7kite',
    ],
    ['https://www.dailymotion.com/kites', ...person],
    ['https://www.dailymotion.com/user/kites/videos', ...person],
    ['https://www.twitch.tv/KiteClub', ...streamer],
    [
      'https://www.tiktok.com/@maker/live',
      'profile',
      'tiktok:@maker',
      'https://www.tiktok.com/@maker',
    ],
    ['https://m.twitch.tv/kiteclub/videos', ...streamer],
    ['https://www.twitch.tv/kiteclub/about', ...streamer],
    [
      'https://www.twitch.tv/kiteclub/videos?filter=highlights&sort=views',
      'profile',
      'twitch:kiteclub/highlights',
      'https://www.twitch.tv/kiteclub/videos?filter=highlights&sort=time',
    ],
    ['https://www.twitch.tv/kiteclub/clips?range=7d', ...clips],
    ['https://www.twitch.tv/kiteclub/videos?filter=clips&range=7d', ...clips],
    [
      'https://www.twitch.tv/collections/o9zKiteBhTJw',
      'collection',
      'twitch:collections/o9zKiteBhTJw',
      'https://www.twitch.tv/collections/o9zKiteBhTJw',
    ],
    ['https://kick.com/KiteClub', 'profile', 'kick:kiteclub', 'https://kick.com/kiteclub/videos'],
    [
      'https://kick.com/kiteclub/clips?sort=view',
      'profile',
      'kick:kiteclub/clips',
      'https://kick.com/kiteclub/clips?sort=date&range=all',
    ],
  ])('is %s', (link, kind, id, url) => {
    expect(readListLink(link)).toEqual({ kind, id, url })
    expect(readListLink(url!)).toEqual({ kind, id, url })
  })

  it.each([
    'https://vimeo.com/900000001',
    'https://vimeo.com/channels/staffpicks/900000001',
    'https://vimeo.com/kites/likes',
    'https://vimeo.com/ondemand/kitefilm',
    'https://vimeo.com/search',
    'https://vimeo.com/--exec%20calc',
    'https://player.vimeo.com/kites',
    'https://vimeo.com.example.org/kites',
    'https://www.dailymotion.com/video/x9kite1',
    'https://www.dailymotion.com/playlist/red',
    'https://www.dailymotion.com/kites/playlists',
    'https://www.dailymotion.com/',
    'https://www.twitch.tv/directory',
    'https://www.twitch.tv/collections/',
    'https://www.twitch.tv/--exec%20calc',
    'https://www.twitch.tv/videos/900000001',
    'https://clips.twitch.tv/RedKite-a_1',
    'https://kick.com/browse',
    'https://kick.com/kiteclub/clips/clip_01KITE0001',
    'https://dai.ly/x9kite1',
  ])('is not %s', (link) => expect(readListLink(link)).toBeUndefined())
})

describe('the places to tick', () => {
  const placesIn = (text: string) => {
    const wanted = readPlaces(text)
    return wanted && Array.from({ length: 12 }, (_, index) => index + 1).filter(wanted)
  }
  it.each([
    ['3 to 5', [3, 4, 5]],
    ['5-3', [3, 4, 5]],
    ['3\u20135', [3, 4, 5]],
    [' 1, 4 , 10 TO 99', [1, 4, 10, 11, 12]],
    ['7', [7]],
    ['20', []],
  ])('are read from "%s"', (text, places) => expect(placesIn(text)).toEqual(places))
  it.each(['', 'first', '1 to', '1, x', '-3', '1 2'])('are not in "%s"', (text) =>
    expect(placesIn(text)).toBeUndefined(),
  )
})
