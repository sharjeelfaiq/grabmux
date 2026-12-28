import { afterEach, expect, it, vi } from 'vitest'
import { nextTime } from '@shared/facts/queue/next-time'

afterEach(() => vi.unstubAllEnvs())

const at = (...date: [number, number, number, number, number]) => new Date(...date).getTime()

it('finds the next time that a clock shows this', () => {
  const evening = at(2026, 11, 31, 22, 15)
  expect(nextTime('23:05', evening)).toBe(at(2026, 11, 31, 23, 5))
  expect(nextTime('02:00', evening)).toBe(at(2027, 0, 1, 2, 0))
  // This minute has begun already.
  expect(nextTime('22:15', evening + 1)).toBe(at(2027, 0, 1, 22, 15))
})

it('keeps to the clock when summer time begins and ends', () => {
  vi.stubEnv('TZ', 'Europe/Berlin')
  // On March 29, 2026, the clock goes from 2:00 to 3:00. What is not there comes an hour later, on that day only.
  const before = at(2026, 2, 28, 23, 0)
  expect(nextTime('07:00', before)).toBe(at(2026, 2, 29, 7, 0))
  expect(at(2026, 2, 29, 7, 0) - before).toBe(7 * 3600_000)
  expect(new Date(nextTime('02:30', before)!).getHours()).toBe(3)
  expect(nextTime('02:30', at(2026, 2, 29, 4, 0))).toBe(at(2026, 2, 30, 2, 30))
  // On October 25, 2026, the hour from 2:00 to 3:00 comes twice.
  const first = at(2026, 9, 25, 2, 10)
  expect(nextTime('02:40', first)).toBe(first + 30 * 60_000)
  expect(nextTime('02:40', first + 3600_000)).toBe(first + 90 * 60_000)
  expect(nextTime('07:00', at(2026, 9, 24, 23, 0))).toBe(at(2026, 9, 25, 7, 0))
  expect(at(2026, 9, 25, 7, 0) - at(2026, 9, 24, 23, 0)).toBe(9 * 3600_000)
})

it('refuses what is no time', () => {
  for (const text of ['', '24:00', '12:60', '7:5', 'soon']) expect(nextTime(text, 0)).toBeNull()
})
