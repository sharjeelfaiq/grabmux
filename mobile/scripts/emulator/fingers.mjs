// Fingers that hold and drag. Android's own command begins to move before the app counts a hold, so this writes what the
// glass of the virtual phone hears.
import { api, APP, shell, size, sleep } from './phone.mjs'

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

/**
 * Events as the kernel of a 64-bit phone reads them: 16 bytes for the time, which it sets itself, and 8 for the event.
 * Each byte is in the form that "print" of Android's shell understands.
 */
function bytesOf(events) {
  const bytes = Buffer.alloc(events.length * 24)
  events.forEach(([type, code, value], at) => {
    bytes.writeUInt16LE(type, at * 24 + 16)
    bytes.writeUInt16LE(code, at * 24 + 18)
    bytes.writeUInt32LE(value, at * 24 + 20)
  })
  return [...bytes].map((byte) => `\\0${byte.toString(8).padStart(3, '0')}`).join('')
}

/** What the glass hears of one finger: that it comes to a place, that it is at another one, and that it goes. */
function oneFinger() {
  const { x, y, press } = glass()
  const { width, height } = size()
  const say = (...events) => `print -nu3 "${bytesOf([...events, [SYNC, 0, 0]])}"`
  const at = (place) => [
    [PLACE, X, Math.round((place.x / width) * x)],
    [PLACE, Y, Math.round((place.y / height) * y)],
  ]
  return {
    down: (place) =>
      say(
        [PLACE, SLOT, 0],
        [PLACE, FINGER, 70],
        ...at(place),
        ...(press > 0 ? [[PLACE, PRESSURE, press >> 1]] : []),
        [KEY, TOUCH, 1],
      ),
    at: (place) => bytesOf([...at(place), [SYNC, 0, 0]]),
    up: say([PLACE, SLOT, 0], [PLACE, FINGER, GONE], [KEY, TOUCH, 0]),
  }
}
/**
 * Android's shell does all of this itself and looks at its own clock, because each program that it starts, also "sleep",
 * takes up to 130 ms on a virtual phone, and then no finger is quick.
 */
const CLOCK = [
  'begin() { a=1${EPOCHREALTIME#*.}; }',
  'passed() { b=1${EPOCHREALTIME#*.}; p=$(( ((b - a + 1000000) % 1000000) / 1000 )); }',
  'rest() { begin; passed; while [ $p -lt $1 ]; do passed; done; }',
].join('; ')
const write = (commands) =>
  shell(`su 0 sh -c 'exec 3>${glass().path}; ${CLOCK}; ${commands.join('; ')}'`)

/** Two quick taps at one place. Between them the app waits a quarter of a second only. */
export function tapTwiceAt(place) {
  const { down, up } = oneFinger()
  const tap = [down(place), 'rest 40', up, 'rest 40']
  write([...tap, ...tap])
}

/**
 * A quick finger that is lifted while it still moves. Where it is follows from the clock, so that it stays as quick when
 * the computer below the virtual phone stops for a moment. Answers with its longest rest in milliseconds.
 */
function flickOnce(from, to) {
  const { down, at, up } = oneFinger()
  const [parts, ms] = [24, 4]
  const places = Array.from({ length: parts + 1 }, (_, part) => ({
    x: from.x + ((to.x - from.x) * part) / parts,
    y: from.y + ((to.y - from.y) * part) / parts,
  }))
  const said = write([
    `set -A way -- ${places.map((place) => `"${at(place)}"`).join(' ')}`,
    down(from),
    'begin; last=0; heard=0; longest=0',
    'hear() { passed; [ $(( p - heard )) -gt $longest ] && longest=$(( p - heard )); heard=$p; }',
    // A glass tells of a finger about every 8 ms.
    `while [ $last -lt ${parts} ]; do passed; now=$(( p / ${ms} )); [ $now -gt ${parts} ] && now=${parts}; ` +
      `[ $now -lt $(( last + 2 )) ] && [ $now -lt ${parts} ] && continue; print -nu3 "\${way[now]}"; hear; last=$now; done`,
    up,
    'hear; echo $longest',
  ])
  return Number(said)
}

/** After 40 ms without news, Android says that the finger stood still. This leaves room for what cannot be measured. */
const STILL_MS = 30
/**
 * Flicks until the finger itself was steady, and then what it does has to happen. "begin" goes to where it starts, and
 * a finger that stood still on its way may already have done it.
 */
export async function flick(begin, isDone) {
  for (let tries = 1; tries <= 12; tries++) {
    const [from, to] = await begin()
    const longest = flickOnce(from, to)
    if (longest < STILL_MS) return
    console.log(`     the finger stood still for ${longest} ms`)
    await sleep(1500)
    if (isDone()) return
  }
  throw new Error('This computer is too busy for a steady finger')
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
