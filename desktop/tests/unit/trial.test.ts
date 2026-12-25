import { expect, it } from 'vitest'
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
