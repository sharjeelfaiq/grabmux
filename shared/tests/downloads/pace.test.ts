import { expect, it } from 'vitest'
import { glideMs, REPORT_EVERY_MS } from '../../src/facts/downloads/pace'

it('glides from one report to the next, and never on the way back', () => {
  expect(glideMs(10, 12)).toBe(REPORT_EVERY_MS)
  // Not worth a motion, because nobody could see it.
  expect(glideMs(10, 10.1)).toBe(0)
  // The download has started again.
  expect(glideMs(60, 0)).toBe(0)
})
