import { expect, it } from 'vitest'
import type { Video } from '../../src/api'
import { videoFacts } from '../../src/ui/video/video-facts'

it('tells the channel, the site and the chapters, as far as they are known', () => {
  const chapter = { title: 'One', startSeconds: 0, endSeconds: 9 }
  const video = { id: 'aqz-KE-bpKQ', channel: 'NASA', chapters: Array(12).fill(chapter) } as Video
  expect(videoFacts(video)).toBe('NASA on YouTube, 12 chapters')
  expect(videoFacts({ ...video, id: 'tiktok:7', chapters: [] })).toBe('NASA on TikTok')
  expect(videoFacts({ ...video, channel: null, chapters: [chapter] })).toBe('YouTube, 1 chapter')
})
