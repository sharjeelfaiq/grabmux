// Fingers that touch something while it still moves by itself. Android stretches what it moves, so that a slow virtual
// phone has time to touch it on its way.
import {
  check,
  goHome,
  look,
  openSettings,
  picture,
  restart,
  runTests,
  setMotion,
  shell,
  size,
  sleep,
  test,
  touch,
  until,
  waitFor,
} from './phone.mjs'
import { isPart, swipeAside } from './swiping.mjs'

/** So many times as long as usual. Coming up then takes 14 seconds. */
const SLOWER = 60
const slowDown = (times) => shell(`settings put global animator_duration_scale ${times}`)
const placeOf = (wanted) =>
  look().find(({ words }) => words.some((text) => wanted.test(text)))?.box ?? null
/** Where it is once nothing moves any more. */
async function restOf(wanted) {
  await waitFor(wanted)
  let last
  await until(
    () => {
      const [before, now] = [last, placeOf(wanted)]
      last = now
      return before && now && before.top === now.top && before.left === now.left
    },
    'its place',
    60,
  )
  return last
}
/** Lets a finger lie at a place for so many seconds, and does something meanwhile. */
async function hold({ x, y }, seconds, run) {
  shell(`input swipe ${x} ${y} ${x} ${y} ${seconds * 1000} > /dev/null 2>&1 & sleep 1`)
  const end = Date.now() + (seconds - 1) * 1000
  const result = await run()
  check(Date.now() < end, 'The finger had gone before the phone was looked at')
  await sleep(end - Date.now() + 500)
  return result
}
/** Looks two times, some seconds after each other. */
async function twice(wanted) {
  // One look can find nothing.
  const see = async () => {
    let box
    await until(() => (box = placeOf(wanted)), 'something to look at', 8)
    return box
  }
  const first = await see()
  await sleep(1500)
  return [first, await see()]
}

const QUALITY = /^Default quality/
const { width, height } = size()

test('stops a panel that comes up, and lets it go on after a touch', async () => {
  await restart()
  setMotion(true)
  await openSettings(/^Quality/)
  const rest = await restOf(QUALITY)
  await goHome()
  await touch('Settings')
  const line = await restOf(/^Quality/)
  slowDown(SLOWER)
  shell(`input tap ${(line.left + line.right) >> 1} ${(line.top + line.bottom) >> 1}`)
  await sleep(3000)
  // Near the lower edge, where the panel is first.
  const [first, second] = await hold({ x: width >> 1, y: Math.round(height * 0.92) }, 25, () => {
    picture('panel-caught')
    return twice(QUALITY)
  })
  console.log(`     Rests at ${rest.top}, was held at ${first.top} and ${second.top}`)
  check(first.top > rest.top + 20, 'The panel was at its place already')
  check(Math.abs(second.top - first.top) < 3, 'The panel went on under the finger')
  slowDown(1)
  const after = await restOf(QUALITY)
  check(Math.abs(after.top - rest.top) < 3, `It is at ${after.top}, not at ${rest.top}`)
})

test('stops a page that glides back, and takes it along', async () => {
  await goHome()
  await touch('Settings')
  const wanted = /^Save to/
  const rest = await restOf(wanted)
  slowDown(SLOWER)
  swipeAside('right', { share: 0.3, ms: 2500 })
  const [first, second] = await hold({ x: Math.round(width * 0.7), y: height >> 1 }, 25, () => {
    picture('page-caught')
    return twice(wanted)
  })
  console.log(`     Rests at ${rest.left}, was held at ${first.left} and ${second.left}`)
  check(first.left > rest.left + 10, 'The page was at its place already')
  check(Math.abs(second.left - first.left) < 3, 'The page went on under the finger')
  // It still glides, and the next finger on it takes it away.
  const at = (share) => `${Math.round(width * share)} ${height >> 1}`
  shell(`input swipe ${at(0.35)} ${at(0.95)} 800`)
  slowDown(1)
  await isPart('Saved')
})

try {
  await runTests('catch')
} finally {
  setMotion(false)
}
