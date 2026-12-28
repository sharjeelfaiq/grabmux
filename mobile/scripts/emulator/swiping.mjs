import { check, find, look, shell, size, until } from './phone.mjs'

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

/** The glass of the virtual phone. Android's command for touches knows only one finger, so this writes what it hears. */
function glass() {
  let device
  for (const line of shell('su 0 getevent -p').split('\n')) {
    const [, path] = /^add device \d+: (\S+)/.exec(line) ?? []
    if (path) device = { path }
    const [, code, most] = /\b(0035|0036)\s*: value \d+, min \d+, max (\d+)/.exec(line) ?? []
    if (code) device[code] = Number(most)
    if (device?.['0035'] && device['0036']) return device
  }
  throw new Error('No glass with several fingers')
}
/** Moves two fingers apart or together around the middle of the screen, in parts of its width. */
export function pinch(from, to) {
  const { path, ...most } = glass()
  const { width, height } = size()
  const [SYNC, KEY, PLACE] = [0, 1, 3]
  const [SLOT, X, Y, FINGER, TOUCH] = [47, 53, 54, 57, 330]
  const events = []
  const put = (apart, isFirst) => {
    for (const finger of [0, 1]) {
      const x = 0.5 + ((finger ? 1 : -1) * apart) / 2
      events.push([PLACE, SLOT, finger])
      if (isFirst) events.push([PLACE, FINGER, 70 + finger])
      events.push([PLACE, X, Math.round(x * most['0035'])])
      events.push([PLACE, Y, Math.round(0.4 * most['0036'])])
      if (isFirst && finger === 0) events.push([KEY, TOUCH, 1])
    }
    events.push([SYNC, 0, 0])
  }
  check(height > width, 'The phone lies on its side')
  const steps = 12
  for (let i = 0; i <= steps; i++) put(from + ((to - from) * i) / steps, i === 0)
  // 4294967295 is what a finger is called that has gone.
  for (const finger of [0, 1]) events.push([PLACE, SLOT, finger], [PLACE, FINGER, 4294967295])
  events.push([KEY, TOUCH, 0], [SYNC, 0, 0])
  shell(`su 0 sh -c '${events.map((event) => `sendevent ${path} ${event.join(' ')}`).join('; ')}'`)
}
