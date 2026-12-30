// Swiping back from the pages above the parts of the bar, with touches of Android. Every page has a test in
// tests/unit/app/swipe-back.test.tsx.
import {
  api,
  APP,
  check,
  find,
  goHome,
  look,
  openDownloads,
  picture,
  restart,
  runTests,
  scrollTo,
  shell,
  size,
  sleep,
  test,
  touch,
  until,
  waitFor,
} from './phone.mjs'
import { isPart, swipeAside } from './swiping.mjs'
import { typeInto } from './typing.mjs'

const isRunning = () => check(shell(`pidof ${APP}`).trim() !== '', 'The app has ended')

test('goes two steps back, to the pages as they were left', async () => {
  await restart()
  await openDownloads()
  await touch('Settings')
  await scrollTo('About and licences')
  const before = find('About and licences').box.top
  await touch('About and licences')
  await waitFor('Included programs')
  check(!find('Which sites work'), 'The page below can be found')
  picture('swipe-back-about')
  swipeAside('right')
  await waitFor('About and licences')
  await until(() => !find('Included programs'), 'the end of the page', 20)
  const after = find('About and licences').box.top
  check(Math.abs(after - before) < 4, `The line was at ${before} and is at ${after}`)
  swipeAside('right')
  await isPart('Downloading')
})

test('follows the finger, and stays when it lets go early', async () => {
  await goHome()
  await touch('Settings')
  await waitFor(/^Save to/)
  const { width, height } = size()
  const at = (share) => `${Math.round(width * share)} ${Math.round(height * 0.45)}`
  // The finger stays on the screen for the picture.
  shell(`input swipe ${at(0.2)} ${at(0.75)} 6000 > /dev/null 2>&1 & sleep 4`)
  picture('swipe-back-half-way')
  await isPart('Saved')
  await touch('Settings')
  await waitFor(/^Save to/)
  swipeAside('right', { share: 0.25, ms: 2500 })
  await sleep(1500)
  check(find(/^Save to/), 'The page has gone')
  swipeAside('left')
  await sleep(1000)
  check(find(/^Save to/), 'A swipe to the left counted')
})

test('scrolls when the finger goes mostly up', async () => {
  const { width, height } = size()
  const [x, y] = [Math.round(width * 0.4), Math.round(height * 0.7)]
  shell(`input swipe ${x} ${y} ${Math.round(width * 0.65)} ${Math.round(height * 0.3)} 150`)
  await sleep(1500)
  check(!look().some(({ isOn, words }) => isOn && words.includes('Saved')), 'The page has gone')
  await goHome()
})

test('keeps a half-typed search', async () => {
  await goHome()
  await touch('Search')
  await typeInto('Video link', 'redki')
  swipeAside('right')
  await isPart('Saved')
  await touch('Search')
  await until(() => find('redki'), 'the words of before', 20)
  await touch('Empty the field')
  await goHome()
})

test('still shows the page after the letters became larger, and goes back from it', async () => {
  await openDownloads()
  await touch('Settings')
  await waitFor(/^Save to/)
  try {
    // Android then makes the window again, with both pages at once.
    shell('settings put system font_scale 1.3')
    await sleep(3000)
    const { width } = size()
    await until(() => (find(/^Save to/)?.box.left ?? width) < width >> 1, 'the page again', 60)
    picture('page-with-larger-letters')
    swipeAside('right')
    await isPart('Downloading')
  } finally {
    shell('settings put system font_scale 1.0')
    await sleep(3000)
  }
  await goHome()
})

test('goes one step with the back gesture of Android, from both edges', async () => {
  const gestures = 'com.android.internal.systemui.navbar.gestural'
  const buttons = 'com.android.internal.systemui.navbar.threebutton'
  const use = (overlay) => shell(`cmd overlay enable-exclusive --category ${overlay}`)
  use(gestures)
  try {
    await sleep(5000)
    // Android draws its buttons and then the app again. Until then a look finds only a part of the screen.
    await isPart('Saved')
    await openDownloads()
    for (const isLeft of [true, false]) {
      await touch('Settings')
      await scrollTo('About and licences')
      await touch('About and licences')
      await waitFor('Included programs')
      const { width, height } = size()
      const y = Math.round(height * 0.45)
      const [from, to] = isLeft ? [1, width >> 1] : [width - 2, width >> 1]
      shell(`input swipe ${from} ${y} ${to} ${y} 250`)
      await waitFor('Which sites work')
      await sleep(1500)
      check(find('Which sites work'), 'The gesture counted twice')
      isRunning()
      shell('input keyevent KEYCODE_BACK')
      await isPart('Downloading')
      isRunning()
    }
    picture(`back-gesture-${api}`)
  } finally {
    use(buttons)
    await sleep(3000)
  }
})

await runTests('swipes back')
