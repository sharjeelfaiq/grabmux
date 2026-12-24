import { expect, it } from 'vitest'
import { formatDuration } from '../../src/shared/format-duration'

it('writes lengths the way video players do', () => {
  expect([0, 58, 185, 634.6, 3723].map(formatDuration)).toEqual([
    '0:00',
    '0:58',
    '3:05',
    '10:35',
    '1:02:03',
  ])
})
