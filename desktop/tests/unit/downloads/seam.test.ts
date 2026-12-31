import { expect, it } from 'vitest'
import { planSeam } from '@shared/backend/parts/seam'

/** Pictures of a video with 10 a second. A capital F is a full one, and each stands where it is decoded. */
const video = (order: string[], delay = 0) =>
  order.map((name, i) => ({
    shown: Number(name.replace('F', '')) / 10,
    decoded: i / 10 - delay,
    isFull: name.endsWith('F'),
  }))
const PLAIN = video(['0F', '1', '2', '3', '4F', '5', '6', '7', '8F', '9'])
const MIXED = video(['0F', '3', '1', '2', '4F', '7', '5', '6', '8F'], 0.1)

it('makes the pictures before the next full one again, and copies the others', () => {
  expect(planSeam(PLAIN, undefined, 0.15, Infinity)).toEqual({
    ...{ start: 0.2, before: 2, full: 0.4, delay: 0 },
  })
  expect(planSeam(PLAIN, PLAIN, 0.4, 0.7)).toMatchObject({ before: 0, full: 0.4, stop: 0.7 })
})

it('makes the last ones again too when they are decoded with a picture behind the end', () => {
  const seam = planSeam(MIXED, MIXED, 0.1, 0.7)
  // The one at 0.7 is not wanted, but those at 0.5 and 0.6 need it.
  expect(seam).toMatchObject({ before: 3, full: 0.4, after: { start: 0.5, count: 2 } })
  expect(seam?.stop).toBeCloseTo(0.4)
  expect(seam?.delay).toBeCloseTo(0.1)
})

it('finds none without a full picture inside, or when others need one from before it', () => {
  expect(planSeam(PLAIN, PLAIN, 0.45, 0.75)).toBeUndefined()
  expect(planSeam(PLAIN, undefined, 0.85, Infinity)).toBeUndefined()
  const open = video(['0F', '1', '4F', '2', '3', '5'])
  expect(planSeam(open, undefined, 0.1, Infinity)).toBeUndefined()
})
