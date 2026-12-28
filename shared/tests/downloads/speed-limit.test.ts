import { expect, it } from 'vitest'
import { readSpeedLimit, speedText } from '../../src/facts/downloads/speed-limit'

it.each([
  ['2', 2],
  [' 2.5 ', 2.5],
  ['0,5', 0.5],
  ['1000', 1000],
  ['', null],
  ['0', undefined],
  ['0.05', undefined],
  ['1001', undefined],
  ['2.', undefined],
  ['-2', undefined],
  ['2 MB', undefined],
  ['fast', undefined],
])('reads the speed "%s" as %s', (text, expected) => {
  expect(readSpeedLimit(text)).toBe(expected)
})

it('writes it with its unit', () => {
  expect(speedText(0.5)).toBe('0.5 MB per second')
})
