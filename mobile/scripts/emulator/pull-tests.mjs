// Pulling the panels down that come from the lower edge, with touches of Android. What a pull closes is in
// tests/unit/app/pull-down.test.tsx.
import { flick } from './fingers.mjs'
import {
  addToQueue,
  check,
  emptyQueue,
  find,
  goHome,
  openDownloads,
  openSettings,
  picture,
  restart,
  runTests,
  shell,
  showClip,
  size,
  sleep,
  test,
  touchBelow,
  touchInMenu,
  until,
  waitFor,
  waitStill,
} from './phone.mjs'

/** A place on the panel: a part of the way from its title, which has this button beside it, to the lower edge. */
async function placeOn(name = 'Close') {
  const { width, height } = size()
  const { top, bottom } = (await waitFor(name)).box
  const title = (top + bottom) >> 1
  return (part) => ({ x: width >> 1, y: Math.round(title + (height - title) * part) })
}
/** From the title, or from another place on the panel. */
async function pull(share, ms, { begin = 0, title } = {}) {
  const at = await placeOn(title)
  const [from, to] = [at(begin), at(begin + share)]
  shell(`input swipe ${from.x} ${from.y} ${to.x} ${to.y} ${ms}`)
  await sleep(1500)
}
/** The choice in the panel. Its words go on with what is chosen. */
const QUALITY = /^Default quality/
const isGone = (wanted) => until(() => !find(wanted), `${wanted} has gone`, 20)

test('closes with a pull and with a flick, and stays when the finger lets go early', async () => {
  await restart()
  await openSettings(/^Quality/)
  await waitStill(QUALITY)
  picture('panel-with-line')
  await pull(0.15, 2500)
  check(find(QUALITY), 'The panel has gone')
  const { box } = find(QUALITY)
  await pull(0.6, 700)
  await isGone(QUALITY)
  await waitFor(/^Save to/)

  await touchBelow(/^Quality/)
  await waitStill(QUALITY)
  check(find(QUALITY).box.top === box.top, 'The panel is not where it was')
  await flick(
    async () => {
      const at = await placeOn()
      return [at(0), at(0.25)]
    },
    () => !find(QUALITY),
  )
  await isGone(QUALITY)
})

test('becomes lighter around the panel while it is pulled', async () => {
  await openSettings(/^Quality/)
  await waitStill(QUALITY)
  const { width, height } = size()
  const { top } = (await waitFor('Close')).box
  const x = width >> 1
  // The finger stays on the screen for the picture.
  shell(
    `input swipe ${x} ${top + 20} ${x} ${Math.round((top + height) / 2)} 6000 > /dev/null 2>&1 & sleep 4`,
  )
  picture('panel-half-pulled')
  await sleep(4000)
  await goHome()
})

test('scrolls a long panel first, and closes it only from its top', async () => {
  shell('settings put system font_scale 2.0')
  try {
    await restart()
    await openSettings(/^Quality/)
    await waitStill(QUALITY)
    await pull(-0.5, 400, { begin: 0.8 })
    const isScrolled = !find(QUALITY) || find(QUALITY).box.top < 0
    picture('panel-scrolled')
    if (isScrolled) {
      const { width, height } = size()
      const x = width >> 1
      shell(`input swipe ${x} ${Math.round(height * 0.4)} ${x} ${Math.round(height * 0.9)} 500`)
      await sleep(1500)
      check(find(QUALITY), 'The panel went away in place of scrolling')
    }
    await pull(0.6, 700)
    await waitFor(/^Save to/)
    await isGone(QUALITY)
  } finally {
    shell('settings put system font_scale 1.0')
  }
})

test('closes the whole panel from its second step', async () => {
  await restart()
  await showClip()
  await touchBelow(/^Options: /)
  await waitStill('Options')
  await pull(0.6, 700, { title: 'Back' })
  await isGone('Back')
  await isGone('Audio only')
})

test('leaves a question where it is', async () => {
  await emptyQueue()
  await showClip()
  await addToQueue()
  await openDownloads()
  await touchInMenu('All waiting videos', 'Start later')
  await waitFor('Pause at another time')
  const { width, height } = size()
  shell(`input swipe ${width >> 1} ${height >> 1} ${width >> 1} ${Math.round(height * 0.9)} 500`)
  await sleep(1500)
  check(find('Pause at another time'), 'The question has gone')
  shell('input keyevent KEYCODE_BACK')
  await emptyQueue()
  await goHome()
})

await runTests('pulls panels')
