import { expect, it } from 'vitest'
import { readListLink } from '../../src/facts/lists/list-link'
import { checkVideoLink, linkTo } from '../../src/facts/sites/video-link'

const track = ['soundcloud:kite-club/red-kites', 'https://soundcloud.com/kite-club/red-kites']
const byNumber = ['soundcloud:tracks/900000001', 'https://api.soundcloud.com/tracks/900000001']
const song = ['bandcamp:kiteclub/red-kites', 'https://kiteclub.bandcamp.com/track/red-kites']
const mix = ['mixcloud:KiteClub/red-kites-1', 'https://www.mixcloud.com/KiteClub/red-kites-1/']

it.each([
  ['https://soundcloud.com/kite-club/red-kites', ...track],
  ['https://m.soundcloud.com/Kite-Club/red-kites?si=abc&utm_source=clipboard', ...track],
  ['https://soundcloud.com/kite-club/red-kites?in=kite-club/sets/hills', ...track],
  [
    'https://on.soundcloud.com/kItE12345',
    'soundcloud:on.soundcloud.com/kItE12345',
    'https://on.soundcloud.com/kItE12345',
  ],
  ['https://api.soundcloud.com/tracks/900000001', ...byNumber],
  [
    'https://w.soundcloud.com/player/?url=https%3A//api.soundcloud.com/tracks/900000001&auto_play=false',
    ...byNumber,
  ],
  [
    'https://w.soundcloud.com/player/?url=https%3A//api.soundcloud.com/tracks/soundcloud%253Atracks%253A900000001',
    ...byNumber,
  ],
  ['https://kiteclub.bandcamp.com/track/red-kites?from=embed', ...song],
  ['https://www.mixcloud.com/KiteClub/red-kites-1/', ...mix],
  [
    'https://player-widget.mixcloud.com/widget/iframe/?hide_cover=1&feed=%2FKiteClub%2Fred-kites-1%2F',
    ...mix,
  ],
  [
    'https://www.mixcloud.com/KiteClub/%D0%BA%D0%B0%D0%B9%D1%82/',
    'mixcloud:KiteClub/кайт',
    'https://www.mixcloud.com/KiteClub/%D0%BA%D0%B0%D0%B9%D1%82/',
  ],
])('accepts %s', (link, id, url) => {
  expect(checkVideoLink(link)).toEqual({ ok: true, id, url })
  expect(linkTo(id!)).toBe(url)
})

it.each([
  ['https://soundcloud.com/kite-club/red-kites/s-aB3dE', 'private', 'link of a track'],
  ['https://soundcloud.com/kite-club/sets/hills/s-aB3dE', 'private', 'only public tracks'],
  ['https://api.soundcloud.com/tracks/1?secret_token=s-aB3dE', 'private', 'SoundCloud'],
  ['https://soundcloud.com/kite-club/likes', 'list', 'a list of tracks'],
  ['https://soundcloud.com/discover', 'no-video', 'Open the track'],
  ['https://w.soundcloud.com/player/?url=https://example.com/1', 'no-video', 'SoundCloud'],
  ['https://bandcamp.com/discover', 'no-video', 'Bandcamp'],
  ['https://kiteclub.bandcamp.com/merch', 'no-video', 'Bandcamp'],
  ['https://kiteclub.bandcamp.com/', 'channel', 'Single tracks work'],
  ['https://kiteclub.bandcamp.com/track/--exec%20x', 'no-video', 'Bandcamp'],
  ['https://kiteclub.bandcamp.com.example.org/track/red', 'other-site', 'another site'],
  ['https://www.mixcloud.com/live/KiteClub/', 'live', 'cannot record streams of Mixcloud'],
  ['https://www.mixcloud.com/KiteClub/favorites/', 'list', 'Mixcloud'],
  ['https://www.mixcloud.com/KiteClub/%E0%A4%A/', 'no-video', 'Mixcloud'],
  ['https://www.mixcloud.com/discover/kites/', 'no-video', 'Mixcloud'],
])('explains %s', (link, problem, text) => {
  const check = checkVideoLink(link)
  expect(check).toMatchObject({ ok: false, problem })
  expect(check.ok ? '' : check.message).toContain(text)
  expect(readListLink(link)).toBeUndefined()
})

it.each([
  [
    'https://m.soundcloud.com/kite-club/sets/hills?si=abc',
    'playlist',
    'soundcloud:kite-club/sets/hills',
    'https://soundcloud.com/kite-club/sets/hills',
  ],
  [
    'https://soundcloud.com/kite-club',
    'profile',
    'soundcloud:kite-club',
    'https://soundcloud.com/kite-club/tracks',
  ],
  [
    'https://kiteclub.bandcamp.com/album/hills',
    'playlist',
    'bandcamp:kiteclub/album/hills',
    'https://kiteclub.bandcamp.com/album/hills',
  ],
  [
    'https://www.mixcloud.com/KiteClub/playlists/hills/',
    'playlist',
    'mixcloud:KiteClub/playlists/hills',
    'https://www.mixcloud.com/KiteClub/playlists/hills/',
  ],
  [
    'https://www.mixcloud.com/KiteClub/',
    'profile',
    'mixcloud:KiteClub',
    'https://www.mixcloud.com/KiteClub/uploads/',
  ],
])('opens the list %s', (link, kind, id, url) => {
  expect(readListLink(link)).toEqual({ kind, id, url })
  // What Grabmux keeps opens the same list again.
  expect(readListLink(url)).toEqual({ kind, id, url })
})

it('opens no list of a private set, of a player or of another page', () => {
  for (const link of [
    'https://soundcloud.com/kite-club/sets/hills/s-aB3dE',
    'https://w.soundcloud.com/player/?url=https%3A//api.soundcloud.com/playlists/1',
    'https://api.soundcloud.com/playlists/1',
    'https://soundcloud.com/discover',
    'https://www.mixcloud.com/discover/',
  ])
    expect(readListLink(link)).toBeUndefined()
})
