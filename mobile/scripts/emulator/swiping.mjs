import { find, look, shell, size, until } from './phone.mjs'

/** The middle of something on the screen. */
export function placeOf(wanted) {
  const { left, top, right, bottom } = find(wanted).box
  return { x: (left + right) >> 1, y: (top + bottom) >> 1 }
}

/** Whether this part is marked in the bar, and shown. A screen reader may hear more than the name. */
export function isShown(name, label = name) {
  const screen = look()
  return (
    screen.some(({ words, isOn }) => isOn && words.some((text) => text.startsWith(label))) &&
    screen.some(({ words, type }) => type.endsWith('TextView') && words.includes(name))
  )
}
export const isPart = (name, label) => until(() => isShown(name, label), `the part ${name}`, 60)

/** Waits until the mark in the bar is behind the open part. Android itself moves it with the finger. */
export const isMarked = (name) =>
  until(
    () => {
      const screen = look()
      const mark = screen.find(({ id }) => id.endsWith('bar-mark'))?.box
      const tab = screen.find(
        ({ words, isOn }) => isOn && words.some((text) => text.startsWith(name)),
      )?.box
      return mark && tab && Math.abs(mark.left + mark.right - tab.left - tab.right) < 12
    },
    `the mark behind ${name}`,
    20,
  )

/**
 * Across the middle of the screen or at another height, away from the edges, which belong to Android. A busy virtual
 * phone may send nothing for more than 40 ms before the finger is lifted. For Android the finger then stood still, and
 * only a way of more than half a page counts. So it goes much further than that.
 */
export function swipeAside(way, { share = 0.76, ms = 600, y } = {}) {
  const { width, height } = size()
  const [near, far] = [0.5 - share / 2, 0.5 + share / 2].map((at) => Math.round(width * at))
  const [from, to] = way === 'left' ? [far, near] : [near, far]
  const at = y ?? Math.round(height * 0.45)
  shell(`input swipe ${from} ${at} ${to} ${at} ${ms}`)
}
