import { expect, it } from 'vitest'
import type { Video } from '../src/api'
import { videoFacts } from '../src/ui/video-facts'

it('tells the channel, the length and the chapters, as far as they are known', () => {
  const video = { channel: 'NASA', durationSeconds: 217, chapters: 12 } as Video
  expect(videoFacts(video)).toBe('NASA, 3:37, 12 chapters')
  expect(videoFacts({ ...video, chapters: 0 }, '64 MB')).toBe('NASA, 3:37, 64 MB')
  expect(videoFacts({ ...video, channel: null, durationSeconds: null, chapters: 1 })).toBe(
    '1 chapter',
  )
})
