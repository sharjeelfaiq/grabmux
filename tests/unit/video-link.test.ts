import { describe, expect, it } from 'vitest'
import { checkVideoLink } from '../../src/shared/video-link'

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
