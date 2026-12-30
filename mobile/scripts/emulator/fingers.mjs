// Fingers that hold and drag. Android's own command begins to move before the app counts a hold, so this writes what the
// glass of the virtual phone hears.
import { api, APP, shell, size } from './phone.mjs'

const [SYNC, KEY, PLACE] = [0, 1, 3]
const [SLOT, X, Y, FINGER, PRESSURE, TOUCH] = [47, 53, 54, 57, 58, 330]
/** What a finger is called that has gone. */
const GONE = 4294967295

/** The virtual phone has a glass for each screen that it could have. Only the first one is shown. */
function glass() {
  const devices = shell('su 0 getevent -p')
    .split(/^add device /m)
    .filter((text) => /\b0035\b/.test(text) && /\b0036\b/.test(text))
  const text = devices.find((text) => /multi_touch_1"/.test(text)) ?? devices[0]
  if (!text) throw new Error('No glass')
  const most = (code) =>
    Number(new RegExp(`\\b${code}\\s*: value \\d+, min \\d+, max (\\d+)`).exec(text)?.[1] ?? 0)
  return { path: /\/dev\/\S+/.exec(text)[0], x: most('0035'), y: most('0036'), press: most('003a') }
}

/** The command for fingers on an upright phone. A number is a rest in seconds, everything else the place of each finger. */
function touching(steps) {
  const { path, x, y, press } = glass()
  const { width, height } = size()
  if (height < width) throw new Error('The phone lies on its side')
  const send = (...events) =>
    events.map((event) => `sendevent ${path} ${event.join(' ')}`).join('; ')
  const isPlaces = (step) => typeof step !== 'number'
  const first = steps.find(isPlaces)
  const commands = steps.map((step) => {
    if (!isPlaces(step)) return `sleep ${step}`
    const events = step.flatMap((place, finger) => [
      [PLACE, SLOT, finger],
      ...(step === first ? [[PLACE, FINGER, 70 + finger]] : []),
      [PLACE, X, Math.round((place.x / width) * x)],
      [PLACE, Y, Math.round((place.y / height) * y)],
      // Android takes a finger without pressure for one that is only near.
      ...(step === first && press > 0 ? [[PLACE, PRESSURE, press >> 1]] : []),
    ])
    return send(...events, ...(step === first ? [[KEY, TOUCH, 1]] : []), [SYNC, 0, 0])
  })
  const lifted = first.flatMap((_, finger) => [
    [PLACE, SLOT, finger],
    [PLACE, FINGER, GONE],
  ])
  return `su 0 sh -c '${[...commands, send(...lifted, [KEY, TOUCH, 0], [SYNC, 0, 0])].join('; ')}'`
}

/** Holds the first place until the app counts it, and then moves to the other one without letting go. */
export function dragging(from, to) {
  const parts = 15
  const way = Array.from({ length: parts }, (_, at) => {
    const share = (at + 1) / parts
    const between = (one, other) => one + (other - one) * share
    return [[{ x: between(from.x, to.x), y: between(from.y, to.y) }], 0.05]
  }).flat()
  return touching([[from], 1, ...way, 0.7])
}
export const dragOver = (from, to) => shell(dragging(from, to))

/** One finger in the middle of something, for what treats Android's own command like a pen. */
export const tapIn = ({ left, top, right, bottom }) =>
  shell(touching([[{ x: (left + right) / 2, y: (top + bottom) / 2 }], 0.05]))

/** Moves two fingers apart or together around the middle of the screen, in parts of its width. */
export function pinch(from, to) {
  const { width, height } = size()
  const steps = 12
  const both = Array.from({ length: steps + 1 }, (_, at) => {
    const half = ((from + ((to - from) * at) / steps) * width) / 2
    return [-half, half].map((aside) => ({ x: width / 2 + aside, y: height * 0.4 }))
  })
  shell(touching(both.flatMap((places) => [places, 0.03])))
}

/** Events as the kernel of a 64-bit phone reads them: 16 bytes for the time, which it sets itself, and 8 for the event. */
function bytesOf(events) {
  const bytes = Buffer.alloc(events.length * 24)
  events.forEach(([type, code, value], at) => {
    bytes.writeUInt16LE(type, at * 24 + 16)
    bytes.writeUInt16LE(code, at * 24 + 18)
    bytes.writeUInt32LE(value, at * 24 + 20)
  })
  return bytes.toString('base64')
}

/**
 * What writes a finger to the glass that is down, at each of these places and up again, each in one piece. Android's own
 * command waits until the app has drawn each step, and one command for each event takes long too. A finger does neither.
 */
function pieces(places) {
  const { path, x, y, press } = glass()
  const { width, height } = size()
  const at = (place) => [
    [PLACE, X, Math.round((place.x / width) * x)],
    [PLACE, Y, Math.round((place.y / height) * y)],
  ]
  const [first, ...others] = places
  const down = [
    [PLACE, SLOT, 0],
    [PLACE, FINGER, 70],
    ...at(first),
    ...(press > 0 ? [[PLACE, PRESSURE, press >> 1]] : []),
    [KEY, TOUCH, 1],
  ]
  const up = [
    [PLACE, SLOT, 0],
    [PLACE, FINGER, GONE],
    [KEY, TOUCH, 0],
  ]
  const all = [down, ...others.map(at), up].map((events) => bytesOf([...events, [SYNC, 0, 0]]))
  const files = all.map((_, index) => `finger-${index}`)
  const ready = all.map((bytes, index) => `echo ${bytes} | base64 -d > ${files[index]}`)
  return {
    ready: ['cd /data/local/tmp', ...ready].join('; '),
    write: files.map((file) => `cat ${file} > ${path}`),
  }
}

/** Two quick taps at one place. Between them the app waits a quarter of a second only. */
export function tapTwiceAt(place) {
  const { ready, write } = pieces([place])
  const tap = write.join('; sleep 0.02; ')
  shell(`su 0 sh -c '${ready}; ${tap}; sleep 0.04; ${tap}'`)
}

/**
 * Rests for 12 ms. The shell looks at its own clock, because a busy phone needs longer than that to start "sleep". Its
 * "cat" starts nothing either, so without a rest the whole way would take no time, and Android would see no speed.
 * The name must not be "r", with which this shell repeats the last command.
 */
const REST =
  'rest() { a=1${EPOCHREALTIME#*.}; b=$a; while [ $(( (b - a + 1000000) % 1000000 )) -lt 12000 ]; do b=1${EPOCHREALTIME#*.}; done; }'

/** A quick finger that is lifted while it still moves. After 40 ms without a step, Android would say that it stood still. */
export function flick(from, to) {
  const steps = 8
  const places = Array.from({ length: steps + 1 }, (_, step) => ({
    x: from.x + ((to.x - from.x) * step) / steps,
    y: from.y + ((to.y - from.y) * step) / steps,
  }))
  const { ready, write } = pieces(places)
  shell(`su 0 sh -c '${ready}; ${REST}; ${write.join('; rest; ')}'`)
}

/** The light taps that Android gave for Grabmux and did not leave out. It keeps a list only since Android 12. */
export function tapsGiven() {
  const list = shell('dumpsys vibrator_manager')
  return list
    .split('\n')
    .filter((line) => line.includes(APP) && !/ignored|cancelled_superseded/i.test(line)).length
}
/** A virtual phone may have nothing that vibrates. Then Android leaves out every tap. */
export const canBeFelt = () =>
  api >= 31 &&
  /hasVibrator[^\n]*true|Vibrator(Id)?s?[^\n]*\[\d/.test(shell('dumpsys vibrator_manager'))
