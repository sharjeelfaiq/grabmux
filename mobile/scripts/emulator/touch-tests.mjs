// What a hand feels and how smoothly things follow a finger, with touches of Android. When there is a light tap
// is in the unit tests, and every touch is in docs/design/README.md.
import {
  api,
  APP,
  check,
  control,
  find,
  goHome,
  look,
  picture,
  pressDownload,
  restart,
  runTests,
  shell,
  showClip,
  size,
  sleep,
  test,
  touch,
  waitFor,
  waitStill,
} from './phone.mjs'
import { canBeFelt, tapsGiven } from './fingers.mjs'
import { isPart, swipeAside } from './swiping.mjs'
import { closeKeyboard, openKeyboard } from './typing.mjs'

const setFeedback = (isOn) => shell(`settings put system haptic_feedback_enabled ${isOn ? 1 : 0}`)

test('gives a light tap, and none when the phone is set to that', async () => {
  if (api < 31) return console.log('     This Android keeps no list of what a hand feels')
  await restart()
  const given = []
  for (const isOn of [false, true]) {
    setFeedback(isOn)
    await sleep(1000)
    await goHome()
    const before = tapsGiven()
    swipeAside('left', { ms: 1500 })
    await isPart('Downloading')
    given.push(tapsGiven() - before)
  }
  console.log(`     Taps without the feedback of the phone: ${given[0]}, with it: ${given[1]}`)
  check(given[0] === 0, 'The setting of the phone does not count')
  if (canBeFelt()) check(given[1] > 0, 'There was no tap')
})

test('shows a keyboard where it is, and only on the page that is open', async () => {
  await restart()
  await touch('Settings')
  await waitFor(/^Save to/)
  const reached = []
  for (let i = 0; i < 4; i++) {
    shell('input keyevent KEYCODE_TAB')
    await sleep(700)
    const words = look().find(({ hasFocus }) => hasFocus)?.words[0]
    if (words) reached.push(words)
  }
  picture('keyboard-outline')
  console.log(`     Reached one after the other: ${reached.join(', ')}`)
  check(new Set(reached).size >= 3, 'The keyboard does not go on')
  check(
    !reached.some((words) => /^(Paste|Saved|Statuses|Downloading)$/.test(words)),
    'It went behind the page',
  )
  await goHome()
})

test('closes only the keyboard with Back, and keeps the panel', async () => {
  const field = 'Name of a new collection'
  await goHome()
  if (!find('More: Local: clip')) {
    await showClip()
    await pressDownload()
    await waitFor('Saved and checked', 90)
    await goHome()
  }
  await touch('More: Local: clip')
  await touch('Collections: Local: clip')
  await waitStill(field)
  // A slow phone lets the app hear of some of these presses, so one alone would say little.
  for (let i = 0; i < 4; i++) {
    check(await openKeyboard(field), 'There is no keyboard')
    await closeKeyboard()
    await waitFor(field, 5)
  }
  await goHome()
})

/** What Android counted for the app since the last time. */
function pictures() {
  const facts = shell(`dumpsys gfxinfo ${APP}`)
  const read = (name) => /\d+/.exec(facts.split(`${name}:`)[1] ?? '')?.[0] ?? '?'
  const late = /Janky frames: (\d+) \(([\d.]+)%\)/.exec(facts)
  return `${read('Total frames rendered')} pictures, ${late?.[1] ?? '?'} of them late (${late?.[2] ?? '?'}%), half within ${read('50th percentile')} ms, 90% within ${read('90th percentile')} ms`
}

test('follows a finger while a video downloads', async () => {
  await restart()
  const { width, height } = size()
  const at = (share) => Math.round(height * share)
  const ways = {
    'Between the parts': async () => {
      swipeAside('left', { ms: 700 })
      await isPart('Downloading')
      swipeAside('right', { ms: 700 })
      await isPart('Saved')
    },
    'Back from a page': async () => {
      await touch('Settings')
      await waitFor(/^Save to/)
      shell(`dumpsys gfxinfo ${APP} reset`)
      swipeAside('right', { ms: 700 })
      await isPart('Saved')
    },
    'A panel': async () => {
      await touch('Settings')
      await touch(/^Quality/)
      await waitFor(/^Default quality/)
      shell(`dumpsys gfxinfo ${APP} reset`)
      shell(`input swipe ${width >> 1} ${at(0.6)} ${width >> 1} ${at(0.95)} 700`)
      await sleep(800)
    },
  }
  for (const [name, move] of Object.entries(ways)) {
    for (const isBusy of [false, true]) {
      if (isBusy) {
        await showClip()
        await control('slow=1')
        await pressDownload()
        await sleep(2000)
      }
      await goHome()
      await isPart('Saved')
      shell(`dumpsys gfxinfo ${APP} reset`)
      await move()
      console.log(
        `     ${name}, ${isBusy ? 'during a download' : 'without a download'}: ${pictures()}`,
      )
      if (isBusy) {
        await control('')
        await goHome()
        await touch(/^Downloading(,|$)/)
        await waitFor('Saved and checked', 120)
      }
      await goHome()
    }
  }
  picture('after-dragging')
})

await runTests('touches')
