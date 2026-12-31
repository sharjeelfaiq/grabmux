import { expect, it } from 'vitest'
import { checkVideoLink, linkTo } from '../../src/facts/sites/video-link'

const pin = ['pinterest:900000001', 'https://www.pinterest.com/pin/900000001/']
const SPOTLIGHT = 'W7_RedKiteOverTheHill-01'
const spotlight = [`snapchat:${SPOTLIGHT}`, `https://www.snapchat.com/spotlight/${SPOTLIGHT}`]
const POST = '7000000000000000001'
const onLinkedIn = (kind: string) => [
  `linkedin:${kind}/${POST}`,
  `https://www.linkedin.com/feed/update/urn:li:${kind}:${POST}`,
]
const onBluesky = (account: string) => [
  `bluesky:${account}/3kitered00001`,
  `https://bsky.app/profile/${account}/post/3kitered00001`,
]
const onThreads = ['threads:DkItE-red_1', 'https://www.threads.com/t/DkItE-red_1']

it.each([
  ['https://www.pinterest.com/pin/900000001/', ...pin],
  ['https://pinterest.co.uk/pin/900000001/?amp_client_id=x', ...pin],
  ['https://de.pinterest.com/pin/red-kites-made-of-paper--900000001/', ...pin],
  ['https://www.pinterest.com/pin/900000001/sent/?invite_code=kite&sender=1', ...pin],
  ['https://pin.it/4kItE_9?x=1', 'pinterest:pin.it/4kItE_9', 'https://pin.it/4kItE_9'],
  [`https://www.snapchat.com/spotlight/${SPOTLIGHT}?share_id=x&locale=de`, ...spotlight],
  [`https://www.snapchat.com/@kiteclub/spotlight/${SPOTLIGHT}`, ...spotlight],
  [
    'https://www.snapchat.com/t/kItE1234',
    'snapchat:t/kItE1234',
    'https://www.snapchat.com/t/kItE1234',
  ],
  [
    'https://t.snapchat.com/kItE1234',
    'snapchat:t.snapchat.com/kItE1234',
    'https://t.snapchat.com/kItE1234',
  ],
  [
    `https://www.linkedin.com/posts/kite-club_red-kites-activity-${POST}-aB3d?utm_source=share&rcm=x`,
    ...onLinkedIn('activity'),
  ],
  [`https://de.linkedin.com/posts/kiteclub_red-ugcPost-${POST}-aB3d`, ...onLinkedIn('ugcPost')],
  [`https://www.linkedin.com/feed/update/urn:li:share:${POST}/`, ...onLinkedIn('share')],
  [`https://www.linkedin.com/feed/update/urn%3Ali%3Aactivity%3A${POST}`, ...onLinkedIn('activity')],
  [
    `https://www.linkedin.com/embed/feed/update/urn:li:ugcPost:${POST}?compact=1`,
    ...onLinkedIn('ugcPost'),
  ],
  ['https://lnkd.in/p/kItE12', 'linkedin:lnkd.in/p/kItE12', 'https://lnkd.in/p/kItE12'],
  ['https://lnkd.in/kItE12', 'linkedin:lnkd.in/kItE12', 'https://lnkd.in/kItE12'],
  ['https://bsky.app/profile/Kites.example/post/3kitered00001', ...onBluesky('kites.example')],
  ['https://bsky.app/profile/did:plc:kite1/post/3kitered00001', ...onBluesky('did:plc:kite1')],
  ['https://www.threads.com/@kite.club/post/DkItE-red_1?xmt=AQGz&slof=1', ...onThreads],
  ['https://threads.net/@kite.club/post/DkItE-red_1/media', ...onThreads],
  ['https://www.threads.net/t/DkItE-red_1/', ...onThreads],
])('accepts %s', (link, id, url) => {
  expect(checkVideoLink(link)).toEqual({ ok: true, id, url })
  expect(linkTo(id!)).toBe(url)
})

it.each([
  ['https://www.pinterest.com/kiteclub/red-kites/', 'list', 'Pinterest'],
  ['https://www.pinterest.com/kiteclub/', 'channel', 'Pinterest'],
  ['https://www.pinterest.com/ideas/kites/900000001/', 'no-video', 'Pinterest'],
  ['https://www.pinterest.com/pin/--exec', 'no-video', 'Pinterest'],
  ['https://www.pinterest.com.example.org/pin/900000001/', 'other-site', 'another site'],
  ['https://www.snapchat.com/@kiteclub', 'story', 'stories of Snapchat'],
  ['https://www.snapchat.com/spotlight', 'no-video', 'Snapchat'],
  ['https://www.snapchat.com/spotlight/--exec', 'no-video', 'Snapchat'],
  ['https://www.linkedin.com/in/kite-club/', 'channel', 'LinkedIn'],
  ['https://www.linkedin.com/learning/kites/welcome', 'sold', 'LinkedIn sells'],
  [`https://www.linkedin.com/events/${POST}/`, 'live', 'cannot record streams of LinkedIn'],
  ['https://www.linkedin.com/jobs/view/1', 'no-video', 'LinkedIn'],
  ['https://www.linkedin.com/posts/kiteclub_red-kites', 'no-video', 'LinkedIn'],
  ['https://bsky.app/profile/kites.example', 'channel', 'Bluesky'],
  ['https://bsky.app/profile/kites.example/feed/kites', 'list', 'Bluesky'],
  ['https://bsky.app/profile/kites.example/post/--exec', 'no-video', 'Bluesky'],
  ['https://bsky.app/search?q=kites', 'no-video', 'Bluesky'],
  ['https://www.threads.com/@kite.club', 'channel', 'Threads'],
  ['https://www.threads.com/@kite.club/post/--exec=rm', 'no-video', 'Threads'],
  ['https://www.threads.com/search?q=kites', 'no-video', 'Threads'],
  ['https://www.threads.com.example.org/t/DkItE-red_1', 'other-site', 'another site'],
  ['https://kites.tumblr.com/post/900000001', 'other-site', 'from Tumblr yet'],
])('explains %s', (link, problem, text) => {
  const check = checkVideoLink(link)
  expect(check).toMatchObject({ ok: false, problem })
  expect(check.ok ? '' : check.message).toContain(text)
})
