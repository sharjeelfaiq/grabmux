import { expect, it } from 'vitest'
import type { Video } from '../src/api'
import { asOne, photosText, postTitle } from '../src/ui/post'

const size = (resolution: number, estimatedBytes: number | null) => ({
  resolution,
  label: `${resolution}p`,
  estimatedBytes,
})
const video = (change: Partial<Video>): Video => ({
  id: 'instagram:CKitePost01#1',
  title: 'Kite',
  channel: null,
  durationSeconds: 3,
  thumbnailUrl: null,
  hasPicture: true,
  qualities: [size(1080, 100), size(360, 10)],
  isPartlyProtected: false,
  heldBack: null,
  chapters: [],
  compatible: size(1080, 100),
  audio: { estimatedBytes: 4 },
  audioM4a: { estimatedBytes: 4 },
  subtitles: [],
  ...change,
})

it('adds up the sizes of the chosen videos, each with the quality that it has', () => {
  const small = video({ qualities: [size(720, 50)], compatible: size(720, 50) })
  const both = asOne([video({}), small])
  expect(both.qualities).toEqual([size(1080, 150), size(720, 60), size(360, 60)])
  expect(both).toMatchObject({ compatible: size(1080, 150), audio: { estimatedBytes: 8 } })
  expect(asOne([small])).toBe(small)
})

it('gives no size when one of them is not known, and no sound that one lacks', () => {
  const silent = video({ qualities: [size(1080, null)], audio: null })
  const both = asOne([video({}), silent])
  expect(both.qualities[0]).toEqual(size(1080, null))
  expect(both).toMatchObject({ audio: null, audioM4a: { estimatedBytes: 8 } })
})

it('says that photos are left out', () => {
  const post = (photos: number) => ({ videos: [video({}), video({})], photos })
  expect(postTitle(post(0))).toBe('2 videos in this post')
  expect(photosText(post(0))).toBeNull()
  expect(photosText(post(1))).toContain('1 photo.')
  expect(photosText(post(3))).toContain('3 photos')
})
