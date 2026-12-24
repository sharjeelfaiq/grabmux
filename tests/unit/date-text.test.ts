import { expect, it } from 'vitest'
import { dateInSentence, dayText } from '../../src/renderer/src/lib/date-text'

it('names today and yesterday, and writes the date of other days', () => {
  const now = new Date(2027, 0, 1, 0, 30)
  expect(dayText(new Date(2027, 0, 1, 0, 5).getTime(), now)).toBe('Today')
  expect(dayText(new Date(2026, 11, 31, 23, 59).getTime(), now)).toBe('Yesterday')
  expect(dayText(new Date(2026, 11, 30, 12).getTime(), now)).toContain('2026')
  expect(dateInSentence(Date.now())).toMatch(/^today, /)
})
