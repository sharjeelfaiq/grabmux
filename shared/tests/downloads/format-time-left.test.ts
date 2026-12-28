import { expect, it } from 'vitest'
import { formatTimeLeft } from '../../src/facts/downloads/format-time-left'

it('writes the remaining time in calm steps', () => {
  expect([3, 41, 61, 600, 3700].map(formatTimeLeft)).toEqual([
    'a few seconds left',
    'about 50 seconds left',
    'about 2 min left',
    'about 10 min left',
    'about 1 h 2 min left',
  ])
})
