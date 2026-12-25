import { describe, expect, it } from 'vitest'
import { listBeside, readListLink } from '@shared/list-link'
import { readPlaces } from '@shared/ui/ticked-range'
import { cleanLink, linkFromAddress, readSeveralLinks } from '@shared/video-link'

const ID = 'PLE-hcHh2ZvPs7zpTCRp9I_XUQaGtDG3YK'
const list = { id: `playlist:${ID}`, url: `https://www.youtube.com/playlist?list=${ID}` }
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
