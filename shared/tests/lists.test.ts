import { describe, expect, it } from 'vitest'
import { listBeside, readListLink, tabIn, tabLink } from '@shared/list-link'
import { readPlaces } from '@shared/ui/ticked-range'
import { cleanLink, linkFromAddress, readSeveralLinks } from '@shared/video-link'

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
    'https://www.tiktok.com/@someone',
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
