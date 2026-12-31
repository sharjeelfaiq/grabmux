import { expect, it } from 'vitest'
import { CHANGED, StreamSizes } from '@shared/backend/downloads/stream-sizes'
import { classifyFailure } from '@shared/backend/engines/classify-failure'

const line = (id: string, sizes: object, status = 'downloading') =>
  `@progress ${JSON.stringify({ id, progress: { status, downloaded_bytes: 10, ...sizes } })}`
function read(...lines: string[]) {
  const { hasChanged, isUnsaid } = lines.reduce((sizes, one) => {
    sizes.read(one)
    return sizes
  }, new StreamSizes())
  return { hasChanged, isUnsaid }
}
const whole = (total: number | null) => line('137', { total_bytes: total })

it('notices that a file has another size after a break', () => {
  expect(read(whole(5000), whole(5000))).toEqual({ hasChanged: false, isUnsaid: false })
  expect(read(whole(5000), whole(4000))).toEqual({ hasChanged: true, isUnsaid: false })
  // Picture and sound are two files.
  expect(read(whole(5000), line('140', { total_bytes: 300 })).hasChanged).toBe(false)
  expect(classifyFailure(CHANGED)).toBe('server')
})

it('notices that nobody has said how large a file is, but not of one in pieces', () => {
  expect(read(whole(null)).isUnsaid).toBe(true)
  const pieces = [5000, 5200].map((size) => line('hls-1', { total_bytes_estimate: size }))
  expect(read(...pieces)).toEqual({ hasChanged: false, isUnsaid: false })
  // The last line has the size of what has arrived.
  expect(read(line('137', { total_bytes: 40 }, 'finished'))).toEqual({
    hasChanged: false,
    isUnsaid: false,
  })
  expect(read('[download] Destination: video.f137.mp4').isUnsaid).toBe(false)
})
