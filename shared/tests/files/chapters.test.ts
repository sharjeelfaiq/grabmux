import { expect, it } from 'vitest'
import { chaptersFile, chaptersOf, chaptersSchema } from '../../src/backend/files/chapters'

it('keeps chapters inside the video, and names those without a title', () => {
  const found = [
    { title: 'Start', start_time: 0, end_time: 10 },
    { title: ' ', start_time: 10 },
    { title: null, start_time: 20, end_time: 99 },
    { title: 'After the end', start_time: 40, end_time: 50 },
    { title: 'Backwards', start_time: 9, end_time: 8 },
  ]
  expect(chaptersOf(found, 30)).toEqual([
    { title: 'Start', startSeconds: 0, endSeconds: 10 },
    { title: 'Chapter 2', startSeconds: 10, endSeconds: 20 },
    { title: 'Chapter 3', startSeconds: 20, endSeconds: 30 },
  ])
  // Without the length of the video, the end of the last one is not known.
  expect(chaptersOf([{ title: 'Open', start_time: 0 }], null)).toEqual([])
  expect(chaptersOf(null, 30)).toEqual([])
  expect(chaptersSchema.parse([{ start_time: 'soon' }])).toBeNull()
})

it('writes no title that FFmpeg could take for something else', () => {
  const title = '[CHAPTER]\nSTART=5; #1 \\ اردو'
  expect(chaptersFile([{ title, startSeconds: 0.5, endSeconds: 61.2345 }])).toBe(
    [
      ';FFMETADATA1',
      '[CHAPTER]',
      'TIMEBASE=1/1000',
      'START=500',
      'END=61235',
      'title=[CHAPTER] START\\=5\\; \\#1 \\\\ اردو',
      '',
    ].join('\n'),
  )
})
