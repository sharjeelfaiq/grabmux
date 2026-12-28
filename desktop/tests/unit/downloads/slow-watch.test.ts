import { expect, it } from 'vitest'
import { SlowWatch } from '@shared/backend/downloads/slow-watch'

const line = (id: string, bytes: number) =>
  `@progress ${JSON.stringify({ id, progress: { status: 'downloading', downloaded_bytes: bytes } })}`
/** What it says about a stream that gets this many kilobytes in each of its seconds. */
function watch(speeds: number[], watched = new SlowWatch(), id = '137') {
  let bytes = 1
  return speeds.flatMap((speed, second) => {
    const isSlow = watched.isSlow(line(id, bytes), second * 1000)
    bytes += speed * 1024
    return isSlow ? [second] : []
  })
}
const during = (seconds: number, speed: number) => Array.from({ length: seconds }, () => speed)

it('notices once that a download has become extremely slow', () => {
  const watched = new SlowWatch()
  expect(watch([...during(30, 2000), ...during(100, 20)], watched)).toEqual([60])
  expect(watch(during(100, 20), watched)).toEqual([])
})

it('says nothing about a slow connection or a short hold-up', () => {
  expect(watch(during(100, 90))).toEqual([])
  expect(watch([...during(10, 2000), ...during(8, 0), ...during(30, 2000)])).toEqual([])
})

it('counts each stream by itself, and ignores all other lines', () => {
  const watched = new SlowWatch()
  expect(watched.isSlow(line('137', 5_000_000), 0)).toBe(false)
  expect(watched.isSlow(line('140', 1000), 25_000)).toBe(false)
  expect(watched.isSlow('[download] Destination: video.f140.m4a', 60_000)).toBe(false)
  expect(watched.isSlow(line('140', 2000), 60_000)).toBe(true)
})
