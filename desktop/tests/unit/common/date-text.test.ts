import { expect, it } from 'vitest'
import { clockText, dateInSentence, dayText } from '@shared/ui/common/date-text'

it('names today and yesterday, and writes the date of other days', () => {
  const now = new Date(2027, 0, 1, 0, 30)
  expect(dayText(new Date(2027, 0, 1, 0, 5).getTime(), now)).toBe('Today')
  expect(dayText(new Date(2026, 11, 31, 23, 59).getTime(), now)).toBe('Yesterday')
  expect(dayText(new Date(2026, 11, 30, 12).getTime(), now)).toContain('2026')
  expect(dateInSentence(Date.now())).toMatch(/^today, /)
})

it('says when something happens, also around midnight and the new year', () => {
  const now = new Date(2026, 11, 31, 23, 50)
  const at = (...date: [number, number, number, number]) =>
    clockText(new Date(...date).getTime(), now)
  expect(at(2026, 11, 31, 2)).toMatch(/^today at \d/)
  expect(at(2027, 0, 1, 2)).toMatch(/^tomorrow at \d/)
  expect(at(2026, 11, 30, 2)).toMatch(/^yesterday at \d/)
  expect(at(2026, 11, 20, 2)).toMatch(/^on .*2026 at \d/)
})
