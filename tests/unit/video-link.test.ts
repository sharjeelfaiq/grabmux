import { describe, expect, it } from 'vitest'
import {
  checkVideoLink,
  linkFromAddress,
  MAX_LINKS,
  readSeveralLinks,
} from '../../src/shared/video-link'

const accepted = {
  ok: true,
  id: 'aqz-KE-bpKQ',
  url: 'https://www.youtube.com/watch?v=aqz-KE-bpKQ',
}

describe('checkVideoLink', () => {
  it.each([
    'https://www.youtube.com/watch?v=aqz-KE-bpKQ',
    'http://youtube.com/watch?v=aqz-KE-bpKQ',
    'https://m.youtube.com/watch?v=aqz-KE-bpKQ&t=42s',
    'https://music.youtube.com/watch?v=aqz-KE-bpKQ',
    'https://www.youtube.com/watch?app=desktop&v=aqz-KE-bpKQ#comments',
    'https://www.youtube.com/watch?v=aqz-KE-bpKQ&list=PL123&index=2',
    'https://youtu.be/aqz-KE-bpKQ',
    'https://youtu.be/aqz-KE-bpKQ?si=abc&t=3',
    'https://www.youtube.com/shorts/aqz-KE-bpKQ',
    'https://youtube.com/shorts/aqz-KE-bpKQ?feature=share',
    'www.youtube.com/watch?v=aqz-KE-bpKQ',
    'youtu.be/aqz-KE-bpKQ',
    '  HTTPS://WWW.YOUTUBE.COM/watch?v=aqz-KE-bpKQ \n',
  ])('accepts %s', (link) => {
    expect(checkVideoLink(link)).toEqual(accepted)
  })

  it.each([
    ['', 'empty'],
    ['   ', 'empty'],
    ['big buck bunny', 'not-a-link'],
    ['bunny', 'not-a-link'],
    ['--exec=calc.exe', 'not-a-link'],
    ['javascript:alert(1)', 'not-a-link'],
    ['file:///C:/video.mp4', 'not-a-link'],
    ['https://vimeo.com/1084537', 'other-site'],
    ['https://youtube.com.example.org/watch?v=aqz-KE-bpKQ', 'other-site'],
    ['https://example.org/?u=youtube.com/watch?v=aqz-KE-bpKQ', 'other-site'],
    ['https://www.youtube.com@example.org/watch?v=aqz-KE-bpKQ', 'other-site'],
    ['https://www.youtube.com/playlist?list=PL123', 'playlist'],
    ['https://www.youtube.com/watch?list=PL123', 'playlist'],
    ['https://www.youtube.com/@BlenderOfficial', 'channel'],
    ['https://www.youtube.com/@BlenderOfficial/shorts', 'channel'],
    ['https://www.youtube.com/channel/UC123', 'channel'],
    ['https://www.youtube.com/c/Blender', 'channel'],
    ['https://www.youtube.com/user/Blender', 'channel'],
    ['https://www.youtube.com/live/aqz-KE-bpKQ', 'live'],
    ['https://www.youtube.com/', 'no-video'],
    ['https://www.youtube.com/watch', 'no-video'],
    ['https://www.youtube.com/watch?v=tooshort', 'no-video'],
    ['https://www.youtube.com/watch?v=aqz-KE-bpKQ%26calc', 'no-video'],
    ['https://www.youtube.com/shorts/', 'no-video'],
    ['https://youtu.be/', 'no-video'],
  ])('rejects %s as %s', (link, problem) => {
    const result = checkVideoLink(link)
    expect(result).toMatchObject({ ok: false, problem })
    expect(!result.ok && result.message.length).toBeGreaterThan(20)
  })
})

describe('readSeveralLinks', () => {
  const idOf = (n: number) => `video_${`${n}`.padStart(5, '0')}`
  const watch = (id: string) => `https://www.youtube.com/watch?v=${id}`

  it('takes each video once and keeps the order', () => {
    const text = `\r\n  https://youtu.be/${idOf(2)}?t=3 \r\n\n${watch(idOf(1))}\nyoutube.com/shorts/${idOf(2)}\n`
    expect(readSeveralLinks(text)).toEqual({
      links: [watch(idOf(2)), watch(idOf(1))],
      refused: [],
      leftOut: 0,
    })
  })

  it('names every line that cannot be used, with its reason', () => {
    const lines = [
      watch(idOf(1)),
      'my notes',
      'https://www.youtube.com/playlist?list=PL123',
      'https://www.youtube.com/@BlenderOfficial',
      'https://vimeo.com/1084537',
    ]
    const found = readSeveralLinks(lines.join('\n'))
    expect(found?.links).toEqual([watch(idOf(1))])
    expect(found?.refused.map(({ text }) => text)).toEqual(lines.slice(1))
    expect(found?.refused[1]?.message).toContain('playlist')
    expect(found?.refused[2]?.message).toContain('channel')
  })

  it('still explains a list without any usable link', () => {
    const list = 'https://www.youtube.com/playlist?list=PL123'
    expect(readSeveralLinks(`${list}\n${list}`)).toMatchObject({ links: [], refused: [{}, {}] })
  })

  it('leaves one line and ordinary text alone', () => {
    for (const text of [
      '',
      watch(idOf(1)),
      `\n${watch(idOf(1))}\n`,
      'some words\nand more words',
    ]) {
      expect(readSeveralLinks(text)).toBeNull()
    }
  })

  it('says how many are over the limit', () => {
    const text = Array.from({ length: MAX_LINKS + 7 }, (_, n) => watch(idOf(n))).join('\n')
    const found = readSeveralLinks(text)
    expect(found?.links).toHaveLength(MAX_LINKS)
    expect(found?.leftOut).toBe(7)
  })
})

describe('linkFromAddress', () => {
  it.each(['aqz-KE-bpKQ', '-----------', '___________'])('reads the video %s', (id) => {
    expect(linkFromAddress(`grabmux://video/${id}`)).toBe(`https://www.youtube.com/watch?v=${id}`)
  })

  it.each([
    '',
    'aqz-KE-bpKQ',
    'grabmux:',
    'grabmux://video',
    'grabmux://video/',
    'grabmux://video/tooshort',
    'grabmux://video/aqz-KE-bpKQ/',
    'grabmux://video/aqz-KE-bpKQ?download=1',
    'grabmux://video/aqz-KE-bpKQ" --exec=calc.exe',
    'grabmux://video/aqz-KE-bpKQ\n',
    'grabmux://video/../aqz-KE-bpKQ',
    'grabmux://video/https://www.youtube.com/watch?v=aqz-KE-bpKQ',
    'grabmux://download/aqz-KE-bpKQ',
    ' grabmux://video/aqz-KE-bpKQ',
    'https://www.youtube.com/watch?v=aqz-KE-bpKQ',
    '--url=grabmux://video/aqz-KE-bpKQ',
  ])('ignores %j', (address) => {
    expect(linkFromAddress(address)).toBeUndefined()
  })
})
