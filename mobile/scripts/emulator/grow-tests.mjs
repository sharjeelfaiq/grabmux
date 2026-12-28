// The picture of a saved video grows into the page Watch and goes back to its place, with the animations of Android.
// Where it begins and ends is in tests/unit/app/growing-picture.test.tsx. Here is what only a real Android shows.
import {
  adb,
  check,
  find,
  goHome,
  open,
  picture,
  pressDownload,
  restart,
  results,
  runTests,
  setMotion,
  shell,
  showClip,
  sleep,
  test,
  waitFor,
  waitStill,
} from './phone.mjs'
import { isPlaying, isSilent, plays, swipe } from './playing.mjs'

const FIRST = 'Watch: Local: clip'
const SECOND = 'Watch: Local: second clip'
const placeOf = async (wanted) => {
  await waitStill(wanted)
  const { left, top, right, bottom } = find(wanted).box
  return `${(left + right) >> 1} ${(top + bottom) >> 1}`
}
/** What is on the screen while something moves. Only a person can judge these pictures. */
function filmed(name, input) {
  const files = [1, 2, 3, 4].map((at) => `/sdcard/${name}-${at}.png`)
  shell(`input ${input} & ${files.map((file) => `screencap -p ${file}`).join('; ')}; wait`)
  for (const file of files) adb('pull', file, `${results}/pictures/`)
  shell(`rm -f ${files.join(' ')}`)
}

test('saves two videos to open', async () => {
  for (const wants of ['', '/second']) {
    await restart(wants)
    await showClip()
    await pressDownload()
    await waitFor('Saved and checked', 90)
  }
})

test('opens from the list and goes back to it', async () => {
  await goHome()
  filmed('grow-open', `tap ${await placeOf(SECOND)}`)
  await plays()
  picture('grow-opened')
  filmed('grow-close', 'keyevent KEYCODE_BACK')
  await isSilent()
  await waitFor(SECOND)
  check(find(FIRST), 'The list is not whole')
})

test('goes back to the video that was reached by a swipe', async () => {
  await goHome()
  shell(`input tap ${await placeOf(SECOND)}`)
  await plays()
  swipe('up')
  await sleep(3000)
  filmed('grow-close-other', 'keyevent KEYCODE_BACK')
  await isSilent()
  await waitFor(FIRST)
})

test('turns round in the middle of opening, and opens again', async () => {
  await goHome()
  const place = await placeOf(SECOND)
  shell(`input tap ${place} & sleep 0.15; input keyevent KEYCODE_BACK; wait`)
  await sleep(2000)
  // On a slow virtual phone, Back may come before the page is there. Then it leaves the app.
  open()
  await goHome()
  await waitFor(SECOND)
  check(!isPlaying(), 'The video plays although it was closed')
  shell(`input tap ${await placeOf(SECOND)}`)
  await plays()
  shell('input keyevent KEYCODE_BACK')
  await waitFor(SECOND)
})

setMotion(true)
try {
  await runTests('grows pictures')
} finally {
  setMotion(false)
}
