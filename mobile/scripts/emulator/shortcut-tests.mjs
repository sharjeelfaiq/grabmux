// The three lines that Android shows while the icon of the app is held (GM-344).
import {
  APP,
  MAIN_PAGE,
  allowNotifications,
  api,
  check,
  find,
  goHome,
  look,
  open,
  openSettings,
  picture,
  pressDownload,
  restart,
  runTests,
  saved,
  shell,
  showClip,
  size,
  sleep,
  test,
  until,
  waitFor,
} from './phone.mjs'

allowNotifications()
const ICON = 'Grabmux Test'
/** Only on the home screen, which can suggest the app too. */
const DATE = /^[A-Z][a-z]+, [A-Z][a-z]+ \d+$/
const WORDS = ['Paste', 'Statuses', 'Downloading']
const NOTES_PRESS = `${APP}/app.grabmux.engine.ShortcutActivity`
const isWatching = /WhatsApp is not on this phone|needs your permission/

/**
 * With a finger on the icon in the list of all apps, as a user does it. While the app has a
 * notification, Android 10 shows it there in place of the third line.
 */
async function press(word, isNotifying = false) {
  const lines = isNotifying && api === 29 ? WORDS.slice(0, 2) : WORDS
  shell('input keyevent KEYCODE_HOME')
  await sleep(1500)
  // On a slow virtual phone Android 16.1 takes a quick swipe back. Then a slow one, and Android's own key, open it.
  const ways = [250, 900]
  const isOpen = async () => {
    if (find(ICON) && !find(DATE)) return true
    const time = ways.shift()
    if (!time) {
      shell('input keyevent KEYCODE_ALL_APPS')
      await sleep(2000)
      return
    }
    // It has another size until the home screen has turned back.
    const { width, height } = size()
    const [from, to] = [Math.round(height * 0.75), Math.round(height * 0.15)]
    shell(`input swipe ${width >> 1} ${from} ${width >> 1} ${to} ${time}`)
    await sleep(1500)
  }
  await until(isOpen, 'the list of all apps', 60)
  const { box: icon } = await waitFor(ICON, 20)
  const [x, y] = [(icon.left + icon.right) >> 1, (icon.top + icon.bottom) >> 1]
  shell(`input swipe ${x} ${y} ${x} ${y} 1200`)
  await waitFor(word, 15)
  await sleep(700)
  picture(`icon-held-${word.toLowerCase()}`)
  const screen = look()
  const heights = lines.map((one) => screen.find(({ words }) => words.includes(one))?.box.top)
  check(!heights.includes(undefined), `Only some lines are there: ${heights.join()}`)
  // Above the icon, the first one is the nearest to the finger.
  const downwards = heights.toSorted((a, b) => a - b).join()
  const upwards = heights.toSorted((a, b) => b - a).join()
  check([downwards, upwards].includes(heights.join()), `In another order: ${heights.join()}`)
  const { box } = screen.find(({ words }) => words.includes(word))
  shell(`input tap ${(box.left + box.right) >> 1} ${(box.top + box.bottom) >> 1}`)
}
const isOnDownloading = () =>
  look().some(({ words, isOn }) => isOn && words.some((text) => /^Downloading(,|$)/.test(text)))

test('opens the statuses from the icon while the app is closed', async () => {
  await restart()
  shell(`am force-stop ${APP}`)
  await press('Statuses')
  await waitFor(isWatching, 60)
  picture('from-icon-statuses')
  // Back leads to Saved, as after a press on the bar.
  shell('input keyevent KEYCODE_BACK')
  await waitFor(MAIN_PAGE, 10)
  check(!find(isWatching), 'Back did not leave the statuses')
})

test('does not repeat the press when Android has ended the app', async () => {
  shell('input keyevent KEYCODE_HOME')
  await sleep(2000)
  shell(`su 0 kill -9 $(pidof ${APP})`)
  await sleep(1000)
  open()
  await waitFor(MAIN_PAGE, 60)
  await sleep(2000)
  check(!find(isWatching), 'The statuses opened again')
})

test('opens Downloading from the icon while the app is behind on another page', async () => {
  await restart()
  await openSettings()
  await press('Downloading')
  await until(isOnDownloading, 'the page Downloading', 20)
  picture('from-icon-downloading')
})

test('pastes from the icon, and leaves an open video alone', async () => {
  await restart('?copied', /^This is the link that you copied/)
  await goHome()
  check(!find('Audio only'), 'The panel is still open')
  await press('Paste')
  await waitFor('Audio only', 60)
  picture('from-icon-paste')
  const before = saved().length
  await press('Paste')
  await waitFor('Audio only', 20)
  check(saved().length === before, 'It was saved without a press')
})

test('is closed to other apps, and knows no other name', async () => {
  const start = (user, name) =>
    shell(`${user} am start -n ${NOTES_PRESS} --es app.grabmux.SHORTCUT ${name} 2>&1 || true`)
  await restart()
  const answer = start('', 'downloading')
  check(/Permission Denial|not exported/.test(answer), `Another app may do it: ${answer}`)
  await sleep(2000)
  check(!isOnDownloading(), 'Another app has opened a page')
  // Android itself may do everything.
  start('su 0', 'settings')
  await sleep(2000)
  await waitFor(MAIN_PAGE, 20)
  check(!isOnDownloading() && !find(isWatching), 'An unknown name has opened a page')
  start('su 0', 'downloading')
  await until(isOnDownloading, 'the page Downloading', 20)
})

test('loses no download, also when the phone is turned', async () => {
  await restart('?unhurried')
  const before = saved().length
  await showClip()
  await pressDownload()
  await press('Statuses', true)
  await waitFor(isWatching, 30)
  await goHome()
  shell('settings put system accelerometer_rotation 0')
  shell('settings put system user_rotation 1')
  await sleep(3000)
  // The third line is missing on Android 10 now.
  const [word, isThere] =
    api === 29 ? ['Statuses', () => find(isWatching)] : ['Downloading', isOnDownloading]
  await press(word, true)
  await until(isThere, `the page ${word}`, 30)
  picture('from-icon-turned')
  shell('settings put system user_rotation 0')
  await sleep(2000)
  check(isThere(), 'Turning the phone has left the page')
  await until(() => saved().length === before + 1, 'the saved video', 90)
})

await runTests('shortcuts')
