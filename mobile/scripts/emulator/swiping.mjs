import { find, look, shell, size, until } from './phone.mjs'

/** The middle of something on the screen. */
export function placeOf(wanted) {
  const { left, top, right, bottom } = find(wanted).box
  return { x: (left + right) >> 1, y: (top + bottom) >> 1 }
}
/** Holds the first place until Android counts it, and then moves to the other one without letting go. */
export const dragOver = (from, to, ms = 1500) =>
  shell(`input draganddrop ${from.x} ${from.y} ${to.x} ${to.y} ${ms}`)

/** Waits until this part is marked in the bar, and shown. A screen reader may hear more than the name. */
export const isPart = (name, label = name) =>
  until(
    () => {
      const screen = look()
      return (
        screen.some(({ words, isOn }) => isOn && words.some((text) => text.startsWith(label))) &&
        screen.some(({ words, type }) => type.endsWith('TextView') && words.includes(name))
      )
    },
    `the part ${name}`,
    60,
  )

/** Across the middle of the screen or at another height, away from the edges, which belong to Android. */
export function swipeAside(way, { share = 0.6, ms = 400, y } = {}) {
  const { width, height } = size()
  const [near, far] = [0.5 - share / 2, 0.5 + share / 2].map((at) => Math.round(width * at))
  const [from, to] = way === 'left' ? [far, near] : [near, far]
  const at = y ?? Math.round(height * 0.45)
  shell(`input swipe ${from} ${at} ${to} ${at} ${ms}`)
}
