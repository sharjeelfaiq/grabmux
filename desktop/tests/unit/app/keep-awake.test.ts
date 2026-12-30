import { expect, it, vi } from 'vitest'
import { createKeepAwake } from '../../../src/main/app/keep-awake'

it('keeps one request while there is work, and lets the screen turn off', () => {
  let next = 0
  const start = vi.fn(() => next++)
  const stop = vi.fn(() => true)
  const keepAwake = createKeepAwake({ start, stop })
  keepAwake(false)
  expect(stop).not.toHaveBeenCalled()

  keepAwake(true)
  keepAwake(true)
  expect(start.mock.calls).toEqual([['prevent-app-suspension']])
  keepAwake(false)
  keepAwake(false)
  // The first request has the number 0.
  expect(stop.mock.calls).toEqual([[0]])

  keepAwake(true)
  keepAwake(false)
  expect(stop.mock.calls).toEqual([[0], [1]])
})
