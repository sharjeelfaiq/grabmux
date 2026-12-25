import { expect, it } from 'vitest'
import type { Video } from '../src/api'
import { videoFacts } from '../src/ui/video-facts'

it('tells the channel, the site and the chapters, as far as they are known', () => {
  const video = { id: 'aqz-KE-bpKQ', channel: 'NASA', chapters: 12 } as Video
  expect(videoFacts(video)).toBe('NASA on YouTube, 12 chapters')
  expect(videoFacts({ ...video, id: 'tiktok:7', chapters: 0 })).toBe('NASA on TikTok')
  expect(videoFacts({ ...video, channel: null, chapters: 1 })).toBe('YouTube, 1 chapter')
})
