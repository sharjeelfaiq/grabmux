// The app with the animations of Android switched on. All other tests run without them, as set in
// android-checks.yml. What they show is not repeated here, only what a motion could disturb.
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import {
  APP,
  LINK,
  addToQueue,
  check,
  control,
  emptyQueue,
  find,
  goHome,
  picture,
  pressDownload,
  restart,
  runTests,
  setMotion,
  shell,
  showClip,
  sleep,
  test,
  touch,
  touchBelow,
  touchInMenu,
  until,
  waitFor,
} from './phone.mjs'

const placeOf = async (wanted) => {
  const { left, top, right, bottom } = (await waitFor(wanted)).box
  return `${(left + right) >> 1} ${(top + bottom) >> 1}`
}
/** So many points of the screen are one dp. */
const dp = Number(/(\d+)\s*$/.exec(shell('wm density').trim())[1]) / 160
/** Does the second thing while the first one still moves. Each "input" needs the same time to start. */
const soonAfter = (first, second) => shell(`input ${first} & sleep 0.15; input ${second}; wait`)

/** What the sign for waiting looks like now, or null when it is not there: a dark shape on a yellow circle. */
function signNow() {
  const shot = execFileSync('adb', ['exec-out', 'screencap'], { maxBuffer: 64e6 })
  const [width, height] = [shot.readUInt32LE(0), shot.readUInt32LE(4)]
  const pixels = shot.subarray(shot.length - width * height * 4)
  let [left, right, top, bottom] = [width, -1, height, -1]
  // Nothing else is yellow in the upper half. The buttons are below.
  for (let at = 0; at < pixels.length / 2; at += 4) {
    if (pixels[at] !== 255 || pixels[at + 1] !== 198 || pixels[at + 2] !== 41) continue
    const [x, y] = [(at / 4) % width, Math.floor(at / 4 / width)]
    left = Math.min(left, x)
    right = Math.max(right, x)
    top = Math.min(top, y)
    bottom = Math.max(bottom, y)
  }
  const size = 48 * dp
  if ([right - left, bottom - top].some((long) => Math.abs(long + 1 - size) > 4)) return null
  const rows = []
  for (let y = top; y <= bottom; y++) {
    rows.push(pixels.subarray((y * width + left) * 4, (y * width + right + 1) * 4))
  }
  return createHash('sha256').update(Buffer.concat(rows)).digest('hex')
}
/** The looks of the sign while the details of the clip are read. */
async function signsWhileReading() {
  await goHome()
  if (find('Not now')) await touch('Not now')
  // Its own command waits until the panel is there, and a slow virtual phone has read the details by then.
  shell(
    `am start -n ${APP}/.MainActivity -a android.intent.action.SEND -t text/plain --es android.intent.extra.TEXT '${LINK}' > /dev/null 2>&1 &`,
  )
  const looks = []
  for (let i = 0; i < 10; i++) looks.push(signNow())
  picture(`reading-${looks.some((look) => look !== null) ? 'with' : 'without'}-sign`)
  await waitFor('Audio only', 60)
  return looks.filter((look) => look !== null)
}

test('moves only when Android allows it, also when that changes', async () => {
  // A fast virtual phone would have read the details before the first look.
  await restart('/unhurried')
  setMotion(false)
  const still = new Set(await signsWhileReading())
  check(still.size <= 1, `The sign had ${still.size} looks although animations are off`)
  setMotion(true)
  // A slow virtual phone may take only one picture of it each time.
  const looks = new Set()
  for (let i = 0; i < 6 && looks.size < 2; i++) {
    for (const look of await signsWhileReading()) looks.add(look)
  }
  check(looks.size > 1, `The sign was seen with ${looks.size} looks`)
})

test('goes through the steps of a panel, and is ready while the panel still goes', async () => {
  await goHome()
  const settings = await placeOf('Settings')
  await showClip()
  await touchBelow(/^Options: /)
  await waitFor('Back')
  await touch('Back')
  await waitFor('What to save')
  soonAfter('keyevent KEYCODE_BACK', `tap ${settings}`)
  await waitFor(/^Save to/)
})

test('counts a press that comes while a page still moves', async () => {
  await goHome()
  const settings = await placeOf('Settings')
  await touch('Settings')
  const quality = await placeOf(/^Quality/)
  const back = await placeOf('Back')
  soonAfter(`tap ${back}`, `tap ${settings}`)
  await waitFor(/^Save to/)
  await goHome()
  soonAfter(`tap ${settings}`, `tap ${quality}`)
  await waitFor(/^Default quality/)
  await goHome()
})

test('adds, moves, removes and brings back a video of the queue', async () => {
  await emptyQueue()
  for (const quality of ['Audio only', /^Plays anywhere, /]) {
    await showClip()
    await touch(quality)
    await addToQueue()
    await waitFor(/^Added to the queue: /)
  }
  await until(() => find('Next') && !find(/^Added to the queue: /), 'the end of the message', 20)
  await waitFor(/^Paused, Audio only.*next$/)
  await touchInMenu('Local: clip', /^Move down: /)
  await touch('Close')
  await waitFor(/^Paused, Plays anywhere.*next$/)
  await touchInMenu('Local: clip', /^Remove: /)
  await waitFor(/^Paused, Audio only.*next$/)
  await touch('Undo')
  await waitFor(/^Paused, Plays anywhere.*next$/)
  picture('queue-with-motion')
  await emptyQueue()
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
