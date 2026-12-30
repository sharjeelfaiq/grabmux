import { expect, it } from 'vitest'
import { startIn } from '../../src/facts/sites/link-time'
import {
  addressOf,
  checkVideoLink,
  cleanLink,
  linkFromAddress,
} from '../../src/facts/sites/video-link'

const WATCH = 'https://www.youtube.com/watch?v=aqz-KE-bpKQ'

it.each([
  [`${WATCH}&t=90`, 90],
  [`${WATCH}&t=90s`, 90],
  [`${WATCH}&t=1m30s`, 90],
  [`${WATCH}&t=1h2m3s`, 3723],
  [`${WATCH}&t=2h`, 7200],
  [`${WATCH}&t=12.5`, 12.5],
  [`${WATCH}#t=1m30s`, 90],
  ['youtu.be/aqz-KE-bpKQ?si=abc&t=42', 42],
  ['https://www.youtube.com/embed/aqz-KE-bpKQ?start=42', 42],
  ['https://www.youtube.com/watch?time_continue=42&v=aqz-KE-bpKQ', 42],
  ['https://vimeo.com/900000001#t=1m5s', 65],
  ['https://www.dailymotion.com/video/x8kites?start=65', 65],
  ['https://www.twitch.tv/videos/900000001?t=1h0m5s', 3605],
  ['https://soundcloud.com/kite-club/red-kites#t=1:05', 65],
])('finds the start in %s', (link, start) => expect(startIn(link)).toBe(start))

it.each([
  WATCH,
  `${WATCH}&t=`,
  `${WATCH}&t=0`,
  `${WATCH}&t=soon`,
  `${WATCH}&t=-5`,
  `${WATCH}&t=1m90m`,
  `${WATCH}&t=99999999999`,
  'https://x.com/kites/status/1900000000000000001?s=20&t=Kq3XyZ_a1b2c3d4e5f6g7h',
  'not a link t=90',
])('finds none in %s', (link) => expect(startIn(link)).toBeUndefined())

it('keeps the start in a clean link, and in the addresses that open Grabmux', () => {
  const clean = `${WATCH}#t=90`
  expect(cleanLink(`${WATCH}&si=who-shared-it&t=1m30s`)).toBe(clean)
  expect(cleanLink(clean)).toBe(clean)
  expect(linkFromAddress('grabmux://video/aqz-KE-bpKQ?t=90s')).toBe(clean)
  expect(linkFromAddress(addressOf(clean))).toBe(clean)
  // Something wrong there never hides the video.
  expect(linkFromAddress('grabmux://video/aqz-KE-bpKQ?t=soon')).toBe(WATCH)
  // The site is never told.
  expect(checkVideoLink(clean)).toMatchObject({ ok: true, url: WATCH })
})

it('knows the clips of YouTube', () => {
  const clip = 'https://www.youtube.com/clip/UgkxMadeUpClip0000000000000000000001'
  const id = 'clip/UgkxMadeUpClip0000000000000000000001'
  expect(checkVideoLink(`${clip}?si=who-shared-it`)).toEqual({ ok: true, id, url: clip })
  expect(linkFromAddress(addressOf(clip))).toBe(clip)
  for (const wrong of ['', '/', '/short', '/Ugkx/../../a', '/--exec-calc.exe']) {
    expect(checkVideoLink(`https://www.youtube.com/clip${wrong}`)).toMatchObject({ ok: false })
  }
})
