// Swiping between the parts of the bar, with touches of Android. The steps in between are in
// tests/unit/app/swipe-parts.test.tsx, and the statuses in status-tests.mjs.
import {
  APP,
  check,
  find,
  goHome,
  openDownloads,
  picture,
  restart,
  runTests,
  shell,
  size,
  sleep,
  test,
  touch,
  until,
  waitFor,
} from './phone.mjs'
import { isMarked, isPart, swipeAside } from './swiping.mjs'

const setFont = (scale) => shell(`settings put system font_scale ${scale}`)

test('goes to the part beside it and back, and no further', async () => {
  await restart()
  await goHome()
  // From the first swipe on, Android moves the mark itself. Before that the app does it.
  await touch(/^Downloading(,|$)/)
  await isMarked('Downloading')
  await touch(/^Saved(,|$)/)
  await isMarked('Saved')
  swipeAside('left')
  await isPart('Downloading')
  await isMarked('Downloading')
  picture('swiped-to-downloading')
  swipeAside('left')
  await isPart('Downloading')
  swipeAside('right')
  await isPart('Saved')
  swipeAside('right')
  await isPart('Saved')
  await isMarked('Saved')
  // The bar works as before, and the row knows where it went.
  await touch(/^Downloading(,|$)/)
  await isPart('Downloading')
  await isMarked('Downloading')
  swipeAside('right')
  await isPart('Saved')
})

test('changes with a short flick, and stays when a slow finger lets go early', async () => {
  await goHome()
  // A busy virtual phone may send nothing for more than 40 ms before the finger is lifted. For Android, such a finger
  // has stopped, and the page goes back.
  for (let i = 0; i < 8 && !find(/^Downloading(,|$)/)?.isOn; i++) {
    swipeAside('left', { share: 0.3, ms: 90 })
    await sleep(1500)
  }
  await isPart('Downloading')
  await goHome()
  swipeAside('left', { share: 0.25, ms: 2500 })
  await sleep(1500)
  await isPart('Saved')
  picture('let-go-early')
})

test('scrolls when the finger goes mostly up, also when it is quick and slanted', async () => {
  const { width, height } = size()
  await goHome()
  for (const aside of [0.15, -0.15, 0.25, -0.25]) {
    const from = `${Math.round(width * (0.5 - aside / 2))} ${Math.round(height * 0.7)}`
    const to = `${Math.round(width * (0.5 + aside / 2))} ${Math.round(height * 0.3)}`
    shell(`input swipe ${from} ${to} 120`)
    await sleep(1200)
    await isPart('Saved')
  }
})

test('leaves the edges to the back gesture of Android, and goes back as before', async () => {
  await openDownloads()
  shell('input keyevent KEYCODE_BACK')
  await isPart('Saved')
})

test('shows every filter with large letters, and swipes the page on them too', async () => {
  setFont('2.0')
  try {
    await restart()
    await goHome()
    const words = () => ['All', 'Videos', 'Sound'].map((name) => find(name)?.box)
    const [all, , sound] = words()
    check(all && sound, 'The filters are missing')
    picture('swipe-large-letters')
    // Beside each other, or below each other where they do not fit. One that is cut would end at the edge.
    const { width } = size()
    check(all.left > 0 && sound.right < width, `The filters end at ${sound.right} of ${width}`)
    swipeAside('left', { y: (all.top + all.bottom) >> 1 })
    await isPart('Downloading')
  } finally {
    setFont('1.0')
  }
})

test('swipes on a phone held sideways, and after it was turned', async () => {
  await restart()
  await openDownloads()
  shell('settings put system accelerometer_rotation 0')
  try {
    shell('settings put system user_rotation 1')
    await until(() => size().width > size().height, 'the wide screen')
    await sleep(2000)
    await isPart('Downloading')
    picture('swipe-sideways')
    swipeAside('right')
    await isPart('Saved')
    swipeAside('left')
    await isPart('Downloading')
  } finally {
    shell('settings put system user_rotation 0')
  }
  await until(() => size().width < size().height, 'the upright screen')
  await sleep(2000)
  await isPart('Downloading')
  swipeAside('right')
  await isPart('Saved')
})

test('does not swipe while a panel is open', async () => {
  await goHome()
  await touch(/^More: Local: /)
  await waitFor(/^Show in folder/)
  // Beside its title, because a finger that stays on a line of the panel presses it.
  const { top, bottom } = find('Close').box
  swipeAside('left', { y: (top + bottom) >> 1 })
  await sleep(1000)
  shell('input keyevent KEYCODE_BACK')
  await isPart('Saved')
  check(shell(`pidof ${APP}`).trim() !== '', 'The app has ended')
})

await runTests('swipes')
