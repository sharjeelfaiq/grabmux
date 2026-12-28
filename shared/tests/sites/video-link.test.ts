import { describe, expect, it } from 'vitest'
import {
  addressOf,
  checkVideoLink,
  linkFromAddress,
  linkTo,
  MAX_LINKS,
  readSeveralLinks,
} from '../../src/facts/sites/video-link'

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
    'https://www.youtube.com/live/aqz-KE-bpKQ?si=abc',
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
    ['https://www.threads.com/@kites/post/Red', 'other-site'],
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

const liveOn = (site: string, url: string) => [`${site}:kiteclub/live`, url] as const

describe('links of other sites', () => {
  const tiktok = [
    'tiktok:7300000000000000001',
    'https://www.tiktok.com/@/video/7300000000000000001',
  ]
  const facebook = ['facebook:900000000000001', 'https://www.facebook.com/watch/?v=900000000000001']
  const instagram = ['instagram:CKitePost01', 'https://www.instagram.com/p/CKitePost01/']
  const onX = ['x:1900000000000000001', 'https://x.com/i/status/1900000000000000001']
  const onReddit = ['reddit:1kite01', 'https://www.reddit.com/comments/1kite01/']
  const vimeo = ['vimeo:900000001', 'https://vimeo.com/900000001']
  const unlisted = ['vimeo:900000001-abc123def4', 'https://vimeo.com/900000001/abc123def4']
  const recording = ['twitch:900000001', 'https://www.twitch.tv/videos/900000001']
  const clip = ['twitch:RedKite-a_1', 'https://clips.twitch.tv/RedKite-a_1']
  const KICK = '01a2a9ae-0000-7bfe-9e4f-46316d8a0001'
  const onKick = [`kick:kiteclub/${KICK}`, `https://kick.com/kiteclub/videos/${KICK}`]
  const kickClip = [
    'kick:kiteclub/clip_01KITE0001',
    'https://kick.com/kiteclub/clips/clip_01KITE0001',
  ]
  const dailymotion = ['dailymotion:x9kite1', 'https://www.dailymotion.com/video/x9kite1']
  const post = 'pfbid0abcdefghijklmnopqrstuvwxyz'
  it.each([
    ['https://www.tiktok.com/@maker/video/7300000000000000001?_r=1&u_code=x&user_id=1', ...tiktok],
    ['tiktok.com/@some.maker_1/photo/7300000000000000001', ...tiktok],
    ['https://m.tiktok.com/v/7300000000000000001.html', ...tiktok],
    ['https://www.tiktok.com/embed/v2/7300000000000000001', ...tiktok],
    ['https://www.tiktok.com/share/video/7300000000000000001/', ...tiktok],
    ['https://vm.tiktok.com/ZMkite123/', 'tiktok:vm/ZMkite123', 'https://vm.tiktok.com/ZMkite123/'],
    ['https://vt.tiktok.com/ZSkite123', 'tiktok:vt/ZSkite123', 'https://vt.tiktok.com/ZSkite123/'],
    [
      'https://www.tiktok.com/t/ZTkite123/',
      'tiktok:t/ZTkite123',
      'https://www.tiktok.com/t/ZTkite123/',
    ],
    ['https://www.facebook.com/reel/900000000000001/?mibextid=abc&s=yW&fs=e', ...facebook],
    ['https://m.facebook.com/watch/?v=900000000000001&ref=sharing', ...facebook],
    ['https://www.facebook.com/kites/videos/a-kite/900000000000001/', ...facebook],
    ['https://de-de.facebook.com/kites/videos/900000000000001', ...facebook],
    ['https://www.facebook.com/video.php?v=900000000000001', ...facebook],
    [
      'https://fb.watch/aBc-12_x/?mibextid=1',
      'facebook:fb.watch/aBc-12_x',
      'https://fb.watch/aBc-12_x/',
    ],
    [
      'https://www.facebook.com/share/v/1AbCdEf/?mibextid=1',
      'facebook:share/v/1AbCdEf',
      'https://www.facebook.com/share/v/1AbCdEf/',
    ],
    [
      'https://www.facebook.com/share/1AbCdEf/',
      'facebook:share/1AbCdEf',
      'https://www.facebook.com/share/1AbCdEf/',
    ],
    [
      `https://www.facebook.com/kites/posts/${post}`,
      `facebook:kites/posts/${post}`,
      `https://www.facebook.com/kites/posts/${post}/`,
    ],
    [
      'https://www.facebook.com/groups/kites/permalink/900000000000001/',
      'facebook:groups/kites/posts/900000000000001',
      'https://www.facebook.com/groups/kites/posts/900000000000001/',
    ],
    [
      `https://www.facebook.com/story.php?story_fbid=${post}&id=5000001`,
      `facebook:5000001/posts/${post}`,
      `https://www.facebook.com/5000001/posts/${post}/`,
    ],
    ['https://www.instagram.com/reel/CKitePost01/?igsh=abc', ...instagram],
    ['https://instagram.com/p/CKitePost01', ...instagram],
    ['https://www.instagram.com/kites/reel/CKitePost01/', ...instagram],
    ['https://www.instagram.com/tv/CKitePost01/', ...instagram],
    [
      'https://www.instagram.com/share/AbCdEf123',
      'instagram:share/AbCdEf123',
      'https://www.instagram.com/share/AbCdEf123/',
    ],
    [
      'https://www.instagram.com/share/reel/AbCdEf123/',
      'instagram:share/reel/AbCdEf123',
      'https://www.instagram.com/share/reel/AbCdEf123/',
    ],
    ['https://x.com/kites/status/1900000000000000001?s=46&t=abc', ...onX],
    ['https://twitter.com/kites/status/1900000000000000001/video/2', ...onX],
    ['https://mobile.twitter.com/kites/status/1900000000000000001/photo/1', ...onX],
    ['https://x.com/i/web/status/1900000000000000001', ...onX],
    ['https://t.co/AbCdEf1234', 'x:t.co/AbCdEf1234', 'https://t.co/AbCdEf1234'],
    ['https://www.reddit.com/r/kites/comments/1kite01/a_red_kite/?utm_source=share', ...onReddit],
    ['https://old.reddit.com/r/kites/comments/1kite01/a_red_kite/abc1234/', ...onReddit],
    ['https://www.reddit.com/user/kite_maker/comments/1kite01/', ...onReddit],
    ['https://www.reddit.com/gallery/1kite01', ...onReddit],
    ['https://redd.it/1kite01', ...onReddit],
    [
      'https://v.redd.it/abc123kite456',
      'reddit:v.redd.it/abc123kite456',
      'https://v.redd.it/abc123kite456',
    ],
    [
      'https://www.reddit.com/r/kites/s/AbCdEf1234',
      'reddit:r/kites/s/AbCdEf1234',
      'https://www.reddit.com/r/kites/s/AbCdEf1234/',
    ],
    ['https://vimeo.com/900000001?share=copy&fl=sv&fe=ci', ...vimeo],
    ['https://player.vimeo.com/video/900000001?autoplay=1', ...vimeo],
    ['https://vimeo.com/channels/staffpicks/900000001', ...vimeo],
    ['https://vimeo.com/groups/kites/videos/900000001', ...vimeo],
    ['https://vimeo.com/showcase/8000001/video/900000001', ...vimeo],
    ['https://vimeo.com/900000001/abc123def4?share=copy', ...unlisted],
    ['https://player.vimeo.com/video/900000001?h=abc123def4&badge=0', ...unlisted],
    ['https://www.dailymotion.com/video/x9kite1?playlist=x7kite', ...dailymotion],
    ['https://www.dailymotion.com/video/x9kite1_red-kites_sport', ...dailymotion],
    ['https://www.dailymotion.com/embed/video/x9kite1?autoplay=1', ...dailymotion],
    ['https://geo.dailymotion.com/player/x86gw.html?video=x9kite1', ...dailymotion],
    ['https://geo.dailymotion.com/player.html?video=x9kite1&mute=true', ...dailymotion],
    ['https://dai.ly/x9kite1', ...dailymotion],
    ['https://www.twitch.tv/videos/900000001?t=1h2m3s', ...recording],
    ['https://m.twitch.tv/kiteclub/v/900000001', ...recording],
    ['https://www.twitch.tv/kiteclub/video/900000001', ...recording],
    ['https://player.twitch.tv/?video=v900000001&parent=example.org', ...recording],
    ['https://www.twitch.tv/kiteclub/schedule?vodID=900000001', ...recording],
    ['https://www.twitch.tv/kiteclub/clip/RedKite-a_1?filter=clips&range=7d', ...clip],
    ['https://clips.twitch.tv/RedKite-a_1', ...clip],
    ['https://clips.twitch.tv/embed?clip=RedKite-a_1&parent=example.org', ...clip],
    [`https://kick.com/KiteClub/videos/${KICK}?t=60`, ...onKick],
    ['https://kick.com/kiteclub/clips/clip_01KITE0001', ...kickClip],
    ['https://kick.com/kiteclub?clip=clip_01KITE0001', ...kickClip],
    // The page of a channel is that of its running stream too.
    ['https://www.twitch.tv/KiteClub', ...liveOn('twitch', 'https://www.twitch.tv/kiteclub')],
    [
      'https://player.twitch.tv/?channel=kiteclub&parent=example.org',
      ...liveOn('twitch', 'https://www.twitch.tv/kiteclub'),
    ],
    ['https://kick.com/KiteClub', ...liveOn('kick', 'https://kick.com/kiteclub')],
    [
      'https://www.tiktok.com/@maker/live?lang=en',
      'tiktok:@maker/live',
      'https://www.tiktok.com/@maker/live',
    ],
  ])('understands %s', (link, id, url) => {
    expect(checkVideoLink(link)).toEqual({ ok: true, id, url })
    // The name alone is enough to find the video again, and its link leads to the same name.
    expect(linkTo(id!)).toBe(url)
    expect(checkVideoLink(url!)).toEqual({ ok: true, id, url })
  })

  it.each([
    ['https://www.tiktok.com/@maker', 'channel', 'profile'],
    ['https://www.tiktok.com/@maker/playlist/Kites-123456', 'playlist', 'playlist'],
    ['https://www.tiktok.com/', 'no-video', 'TikTok'],
    ['https://www.tiktok.com/@maker/video/--exec', 'no-video', 'TikTok'],
    ['https://www.facebook.com/kites', 'channel', 'lists of Facebook at the moment'],
    ['https://www.facebook.com/stories/123456/abc', 'story', 'Facebook'],
    ['https://www.tiktok.com/shortdrama/episode/7300000000000000001/2', 'drama', 'TikTok'],
    ['https://www.facebook.com/photo/?fbid=123456', 'no-video', 'Facebook'],
    ['https://www.facebook.com/watch/', 'no-video', 'Facebook'],
    ['https://www.facebook.com/a%2F..%2Fb/posts/123456', 'no-video', 'Facebook'],
    ['https://www.instagram.com/kites/', 'channel', 'lists of Instagram at the moment'],
    ['https://www.instagram.com/stories/', 'story', 'Instagram'],
    ['https://www.instagram.com/explore/tags/kites/', 'list', 'Instagram at the moment'],
    ['https://www.instagram.com/reels/audio/123456/', 'list', 'Single videos work'],
    ['https://www.tiktok.com/music/Kite-song-7300000000000000001', 'list', 'TikTok at the moment'],
    ['https://www.tiktok.com/sticker/Kite-hat-7300001', 'list', 'Single videos work'],
    ['https://www.tiktok.com/tag/kites', 'list', 'Single videos work'],
    ['https://x.com/kites', 'channel', 'lists of X at the moment'],
    ['https://x.com/i/broadcasts/1abcKite', 'live', 'live'],
    ['https://x.com/i/spaces/1abcKite', 'live', 'live'],
    ['https://x.com/hashtag/kites', 'list', 'Single videos work'],
    ['https://x.com/home', 'no-video', 'X'],
    ['https://x.com/kites/status/--exec', 'no-video', 'X'],
    ['https://x.com.example.org/kites/status/1900000000000000001', 'other-site', 'another site'],
    ['https://notx.com/kites/status/1900000000000000001', 'other-site', 'another site'],
    ['https://www.reddit.com/r/kites/', 'channel', 'lists of Reddit at the moment'],
    ['https://www.reddit.com/user/kite_maker/', 'channel', 'lists of Reddit at the moment'],
    ['https://www.reddit.com/', 'no-video', 'Reddit'],
    ['https://i.redd.it/kite.jpg', 'no-video', 'Reddit'],
    ['https://www.reddit.com/r/kites/comments/..%2F..', 'no-video', 'Reddit'],
    ['https://vimeo.com/ondemand/kitefilm/900000001', 'sold', 'sells or rents'],
    ['https://vimeo.com/event/900001', 'live', 'live'],
    ['https://vimeo.com/channels/staffpicks', 'playlist', 'Vimeo at the moment'],
    ['https://vimeo.com/kites/likes', 'channel', 'Vimeo at the moment'],
    ['https://vimeo.com/search?q=kites', 'no-video', 'Vimeo'],
    ['https://vimeo.com/channels/staffpicks/--exec', 'no-video', 'Vimeo'],
    ['https://vimeo.com.example.org/900000001', 'other-site', 'another site'],
    ['https://www.dailymotion.com/video/kABCdefGHIjklMNOpqr', 'private', 'only public videos'],
    ['https://www.dailymotion.com/kites/playlists', 'channel', 'Dailymotion at the moment'],
    ['https://www.dailymotion.com/search/kites/videos', 'no-video', 'Dailymotion'],
    ['https://www.twitch.tv/directory/game/Kites', 'no-video', 'Twitch'],
    ['https://www.twitch.tv/videos/--exec', 'no-video', 'Twitch'],
    ['https://clips.twitch.tv/', 'no-video', 'Twitch'],
    ['https://twitch.tv.example.org/videos/900000001', 'other-site', 'another site'],
    ['https://kick.com/browse/live', 'no-video', 'Kick'],
    ['https://kick.com/kiteclub/videos/900000001', 'no-video', 'Kick'],
    ['https://kick.com/kiteclub?clip=--exec', 'no-video', 'Kick'],
    ['https://dai.ly/--exec', 'no-video', 'Dailymotion'],
    ['https://www.threads.com/@kites/post/Red', 'other-site', 'Threads yet'],
    [
      'https://tiktok.com.example.org/@maker/video/7300000000000000001',
      'other-site',
      'another site',
    ],
    ['https://notfacebook.com/reel/900000000000001', 'other-site', 'another site'],
    ['https://192.168.1.1/reel/900000000000001', 'other-site', 'another site'],
    ['http://localhost/reel/900000000000001', 'not-a-link', 'not a link'],
  ])('explains %s as %s', (link, problem, words) => {
    const result = checkVideoLink(link)
    expect(result).toMatchObject({ ok: false, problem })
    expect(!result.ok && result.message).toContain(words)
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
      'https://example.org/1084537',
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
    // The code for a phone means nothing to a PC.
    `grabmux://connect/192.168.0.5/47653/${'0a'.repeat(32)}`,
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
  it.each([
    'https://www.youtube.com/watch?v=aqz-KE-bpKQ',
    'https://www.tiktok.com/@someone/video/7300000000000000001',
    'https://vt.tiktok.com/ZSmadeUp1/',
    'https://www.facebook.com/reel/1000000000000001',
    'https://www.instagram.com/reel/CKiteReel01/',
  ])('reads the link of any site: %s', (link) => {
    const check = checkVideoLink(link)
    expect(check.ok).toBe(true)
    expect(linkFromAddress(addressOf(link))).toBe(check.ok && check.url)
    expect(
      linkFromAddress(addressOf(`${link}${link.includes('?') ? '&' : '?'}igsh=who-shared-it&_r=1`)),
    ).toBe(check.ok && check.url)
  })

  const wrapped = (text: string) => `grabmux://open/${encodeURIComponent(text)}`
  it.each([
    'grabmux://open/',
    'grabmux://open/https://www.tiktok.com/@someone/video/7300000000000000001',
    'grabmux://open/https%3A%2F%2Fwww.tiktok.com%2F%',
    'grabmux://open/https%3A%2F%2Fwww.tiktok.com%2F%FF',
    `${wrapped('https://www.youtube.com/watch?v=aqz-KE-bpKQ')}\n`,
    `${wrapped('https://www.youtube.com/watch?v=aqz-KE-bpKQ')}" --exec=calc.exe`,
    `${wrapped('https://www.youtube.com/watch?v=aqz-KE-bpKQ')}?download=1`,
    wrapped(wrapped('https://www.youtube.com/watch?v=aqz-KE-bpKQ')),
    wrapped('www.youtube.com/watch?v=aqz-KE-bpKQ'),
    wrapped('file:///C:/Windows/win.ini'),
    wrapped('https://127.0.0.1/watch?v=aqz-KE-bpKQ'),
    wrapped('https://192.168.1.1/admin'),
    wrapped('https://localhost/watch?v=aqz-KE-bpKQ'),
    wrapped('https://www.tiktok.com.example.com/@someone/video/7300000000000000001'),
    wrapped('https://someone@example.com/https://www.tiktok.com/video/7300000000000000001'),
    wrapped('https://example.com/a'),
    wrapped('https://www.youtube.com/@a'),
    wrapped('https://www.tiktok.com/@someone/liked'),
    wrapped('https://www.youtube.com/watch?v=aqz-KE-bpKQ --exec calc.exe'),
    wrapped(`https://www.youtube.com/watch?v=aqz-KE-bpKQ&x=${'a'.repeat(2000)}`),
  ])('ignores the link in %j', (address) => {
    expect(linkFromAddress(address)).toBeUndefined()
  })
})

describe('links of Instagram stories', () => {
  const highlight = 'https://www.instagram.com/stories/highlights/18090946048123978/'
  it.each([
    ['https://www.instagram.com/stories/kites/?igsh=x', 'https://www.instagram.com/stories/kites/'],
    [
      'https://instagram.com/stories/kites/3570766765028588805?igsh=x',
      'https://www.instagram.com/stories/kites/3570766765028588805/',
    ],
    [highlight, highlight],
    [
      `https://www.instagram.com/s/${btoa('highlight:18090946048123978')}?story_media_id=1`,
      highlight,
    ],
  ])('reads %s', (link, url) => {
    expect(checkVideoLink(link)).toMatchObject({ ok: true, url })
  })

  it.each([
    'https://www.instagram.com/stories/highlights/',
    'https://www.instagram.com/stories/kites/not-a-number',
    'https://www.instagram.com/s/%%%',
    `https://www.instagram.com/s/${btoa('user:1')}`,
  ])('refuses %s', (link) => expect(checkVideoLink(link).ok).toBe(false))

  it('are opened one at a time', () => {
    const found = readSeveralLinks(`${highlight}\nhttps://youtu.be/aqz-KE-bpKQ`)
    expect(found?.links).toHaveLength(1)
    expect(found?.refused[0]?.message).toContain('Paste it on its own')
  })
})
