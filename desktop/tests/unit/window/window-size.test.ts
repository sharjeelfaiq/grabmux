import { expect, it } from 'vitest'
import { startSize } from '../../../src/main/window/window-size'

it('starts at the designed size, or smaller when the screen is small', () => {
  expect(startSize({ width: 1920, height: 1032 })).toEqual({ width: 1180, height: 800 })
  // A 1366 by 768 laptop at 150% scaling.
  expect(startSize({ width: 910, height: 472 })).toEqual({ width: 910, height: 472 })
  expect(startSize({ width: 500, height: 300 })).toEqual({ width: 640, height: 440 })
})
