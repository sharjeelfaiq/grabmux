import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { FAILURES, type FailureKind } from '@shared/facts/problems/failures'
import { SITE_IDS, SITES } from '@shared/facts/sites/sites'
import { resultOf, table } from '../../scripts/check-sites'
import { errorsIn, report } from '../../scripts/trial'

it('tells what yt-dlp said without the video or an address', () => {
  const output = `[TikTok] Extracting URL: https://www.tiktok.com/@maker/video/7300000000000000001
WARNING: something
ERROR: [TikTok] 7300000000000000001: Unable to open https://www.tiktok.com/@maker/video/7300000000000000001 (caused by 403)`
  const text = errorsIn(output, 'tiktok:7300000000000000001')
  expect(text).toBe('ERROR: [TikTok] ...: Unable to open https://... (caused by 403)')
})

it('counts for each site, and names no link', () => {
  const saved = { seconds: 2.34, qualities: ['720p', '360p'], megabytes: 1.25, problem: null }
  const failed = { seconds: null, qualities: [], megabytes: null, problem: 'sign-in: Asks.' }
  const trials = [
    { videoId: 'tiktok:7300000000000000001', trial: saved },
    { videoId: 'instagram:share/ABC123', trial: failed },
    { videoId: 'tiktok:vm/ZMkite123', trial: failed },
  ]
  expect(report(trials)).toBe(`TikTok: 1 of 2 saved
Instagram: 0 of 1 saved

TikTok 1: saved and checked, 1.3 MB; details in 2.3 s; 720p, 360p
Instagram 1: NOT SAVED; sign-in: Asks.
TikTok 2: NOT SAVED; sign-in: Asks.`)
})

it('says for each site whether it works, is slow, has changed or wants a sign-in', () => {
  const saved = { seconds: 2, qualities: ['720p'], megabytes: 1, problem: null }
  const failed = { seconds: null, qualities: [], megabytes: null, problem: 'Asks.' }
  expect(resultOf(saved)).toBe('works')
  expect(resultOf({ ...saved, seconds: 31 })).toBe('slow')
  expect(resultOf({ ...failed, kind: 'extraction' })).toBe('changed')
  expect(resultOf({ ...failed, kind: 'network' })).toBe('no connection')
  expect(resultOf({ ...failed, kind: 'drm' })).toBe('choose another link')
  const text = table([
    { videoId: 'aqz-KE-bpKQ', trial: saved },
    { videoId: 'instagram:CKiteReel01', trial: saved },
    { videoId: 'instagram:CKiteReel02', trial: { ...failed, kind: 'sign-in' } },
  ])
  expect(text).toBe(`YouTube      works
TikTok       not tried
Facebook     not tried
Instagram    works, sign-in needed (sign-in)
X            not tried
Reddit       not tried
Vimeo        not tried
Dailymotion  not tried
Twitch       not tried
Kick         not tried
Pinterest    not tried
Snapchat     not tried
LinkedIn     not tried
Threads      not tried
Bluesky      not tried
SoundCloud   not tried
Bandcamp     not tried
Mixcloud     not tried`)
})

it('has something to do for every result in the guide, and names every site', () => {
  const guide = readFileSync(join(import.meta.dirname, '../../../docs/maintenance.md'), 'utf8')
  const kinds = Object.keys(FAILURES) as FailureKind[]
  const failed = { seconds: null, qualities: [], megabytes: null, problem: null }
  for (const result of new Set(kinds.map((kind) => resultOf({ ...failed, kind })))) {
    expect(guide).toContain(`| ${result} `)
  }
  const form = readFileSync(
    join(import.meta.dirname, '../../../.github/ISSUE_TEMPLATE/feedback.yml'),
    'utf8',
  )
  for (const site of SITE_IDS) expect(form).toContain(`        - ${SITES[site]}\n`)
})
