// The app with the animations of Android switched on. All other tests run without them, as set in
// android-checks.yml. What they show is not repeated here, only what a motion could disturb.
import { execFileSync } from 'node:child_process'
import {
  APP,
  LINK,
  check,
  control,
  find,
  goHome,
  picture,
  pressDownload,
  restart,
  runTests,
  share,
  shell,
  showClip,
  sleep,
  test,
  touch,
  touchBelow,
  until,
  waitFor,
} from './phone.mjs'

function setMotion(isOn) {
  for (const kind of ['window_animation', 'transition_animation', 'animator_duration']) {
    shell(`settings put global ${kind}_scale ${isOn ? 1 : 0}`)
  }
}
const placeOf = async (wanted) => {
  const { left, top, right, bottom } = (await waitFor(wanted)).box
  return `${(left + right) >> 1} ${(top + bottom) >> 1}`
}
/** Does the second thing while the first one still moves. Each "input" needs the same time to start. */
const soonAfter = (first, second) => shell(`input ${first} & sleep 0.15; input ${second}; wait`)

/** Where the thin yellow line begins from the left, or null when there is none. */
function lineStart() {
  const shot = execFileSync('adb', ['exec-out', 'screencap'], { maxBuffer: 64e6 })
  const [width, height] = [shot.readUInt32LE(0), shot.readUInt32LE(4)]
  const pixels = shot.subarray(shot.length - width * height * 4)
  const isYellow = (at) => pixels[at] === 255 && pixels[at + 1] === 198 && pixels[at + 2] === 41
  let rows = 0
  let start = null
  for (let y = 0; y < height; y++) {
    let x = 0
    while (x < width && !isYellow((y * width + x) * 4)) x++
    if (x < width) {
      rows++
      start = Math.min(start ?? width, x)
    } else {
      // A button is higher.
      if (rows >= 6 && rows <= 16) return start
      rows = 0
      start = null
    }
  }
  return null
}
/** What the line does while the details of the clip are read. */
async function linesWhileReading() {
  await goHome()
  share(LINK)
  const starts = []
  for (let i = 0; i < 6; i++) starts.push(lineStart())
  picture(`reading-${starts.some((start) => start !== null) ? 'with' : 'without'}-motion`)
  await waitFor('Audio only', 60)
  return starts.filter((start) => start !== null)
}

test('moves only when Android allows it, also when that changes', async () => {
  await restart()
  setMotion(false)
  check((await linesWhileReading()).length === 0, 'A line runs although animations are off')
  setMotion(true)
  // A slow virtual phone may take only one picture of it each time. A line that stands still would be in
  // the same place in all of them.
  const places = new Set()
  for (let i = 0; i < 6 && places.size < 2; i++) {
    for (const start of await linesWhileReading()) places.add(start)
  }
  check(places.size > 1, `The line was seen in ${places.size} places`)
})

test('goes through the steps of a panel, and is ready while the panel still goes', async () => {
  await goHome()
  const settings = await placeOf('Settings')
  await showClip()
  await touchBelow(/^More choices: /)
  await waitFor('Back')
  await touch('Back')
  await waitFor('What to save')
  soonAfter('keyevent KEYCODE_BACK', `tap ${settings}`)
  await waitFor('Done')
})

test('counts a press that comes while a page still moves', async () => {
  await goHome()
  const settings = await placeOf('Settings')
  await touch('Settings')
  const files = await placeOf('Files')
  const done = await placeOf('Done')
  soonAfter(`tap ${files}`, `tap ${done}`)
  await until(() => find('Settings') && !find('Done'), 'the way back to the first page', 20)
  soonAfter(`tap ${settings}`, `tap ${files}`)
  await until(() => find('Files')?.isOn, 'the group Files', 20)
  await goHome()
})

test('adds, moves, removes and brings back a video of the queue', async () => {
  for (const quality of ['Audio only', /^Plays anywhere /]) {
    await showClip()
    await touch(quality)
    await touch('Add to queue')
    await waitFor(/^Added to the queue: /)
  }
  await until(() => find('Next') && !find(/^Added to the queue: /), 'the end of the message', 20)
  await touchBelow('Change list')
  await waitFor(/^Audio only.*next$/)
  await touchBelow(/^Move down: /)
  await waitFor(/^Plays anywhere.*next$/)
  await touch(/^Remove: /)
  await waitFor(/^Audio only.*next$/)
  await touch('Undo')
  await waitFor(/^Plays anywhere.*next$/)
  picture('queue-with-motion')
  for (let i = 0; i < 6 && find('Done changing'); i++) await touch(/^Remove: /)
  check(!find('Done changing'), 'Something is still waiting')
})

/** How much of one processor the app itself uses in ten seconds, in percent. */
async function processorUse() {
  const ticks = () => {
    const [pid] = shell(`pidof ${APP}`).trim().split(/\s+/)
    const facts = shell(`cat /proc/${pid}/stat`).split(') ')[1].split(' ')
    // The time in the app and in the system, in hundredths of a second.
    return Number(facts[11]) + Number(facts[12])
  }
  const [before, start] = [ticks(), Date.now()]
  await sleep(10_000)
  return ((ticks() - before) * 1000) / (Date.now() - start)
}

test('saves a video from start to end', async () => {
  const uses = []
  for (const isOn of [false, true]) {
    setMotion(isOn)
    await showClip()
    await control('slow=1')
    await pressDownload()
    await sleep(3000)
    uses.push(await processorUse())
    picture(`download-${isOn ? 'with' : 'without'}-motion`)
    await control('')
    await waitFor('Saved and checked', 120)
  }
  const [without, withMotion] = uses.map((use) => use.toFixed(1))
  console.log(
    `     The app used ${withMotion}% of one processor with motion and ${without}% without`,
  )
})

setMotion(true)
try {
  await runTests('motion')
} finally {
  setMotion(false)
}
