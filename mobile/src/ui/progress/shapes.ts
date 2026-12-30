/**
 * The shapes of the sign for waiting, in the order of docs/design: a burst, a cookie, a pentagon, a pill, a sun, another
 * cookie and an oval. Each is a list of how far its edge is from the middle, all the way around, so the way from one to the
 * next is the same for all of them.
 */
const POINTS = 120

type Edge = (turn: number) => number

/** A circle with soft teeth. */
const teeth =
  (count: number, depth: number): Edge =>
  (turn) =>
    1 - depth + depth * Math.cos(count * turn)
/** The more power, the straighter the sides and the sharper the corners. */
const sides =
  (count: number, power: number): Edge =>
  (turn) => {
    let sum = 0
    for (let side = 0; side < count; side++) {
      sum += Math.max(0, Math.cos(turn - (side * 2 * Math.PI) / count)) ** power
    }
    return sum ** (-1 / power)
  }
const long =
  (width: number, power: number): Edge =>
  (turn) =>
    (Math.abs(Math.cos(turn)) ** power + Math.abs(Math.sin(turn) / width) ** power) ** (-1 / power)

/** The farthest point of each is 1 away from the middle. */
function around(edge: Edge): number[] {
  const all = Array.from({ length: POINTS }, (_, at) => edge((at * 2 * Math.PI) / POINTS))
  const most = Math.max(...all)
  return all.map((far) => Number((far / most).toFixed(4)))
}

export const SHAPES: readonly (readonly number[])[] = [
  teeth(10, 0.1),
  teeth(9, 0.06),
  sides(5, 12),
  long(0.66, 2.5),
  teeth(8, 0.09),
  teeth(4, 0.12),
  long(0.64, 2),
].map(around)
