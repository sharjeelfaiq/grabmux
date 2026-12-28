import { expect, it } from 'vitest'
import { nextTime } from '@shared/facts/queue/next-time'

const at = (...date: [number, number, number, number, number]) => new Date(...date).getTime()

it('finds the next time that a clock shows this', () => {
  const evening = at(2026, 11, 31, 22, 15)
  expect(nextTime('23:05', evening)).toBe(at(2026, 11, 31, 23, 5))
  expect(nextTime('02:00', evening)).toBe(at(2027, 0, 1, 2, 0))
  // This minute has begun already.
  expect(nextTime('22:15', evening + 1)).toBe(at(2027, 0, 1, 22, 15))
})

it('refuses what is no time', () => {
  for (const text of ['', '24:00', '12:60', '7:5', 'soon']) expect(nextTime(text, 0)).toBeNull()
})
