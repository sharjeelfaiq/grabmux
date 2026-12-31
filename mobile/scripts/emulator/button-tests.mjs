// The button over other apps (GM-577), over a made-up app that has the name of TikTok. The real apps are not on a virtual
// phone, so whether their buttons are found has to be tried on a real one. "uiautomator" stops every such button while it
// looks at the screen, so these tests ask Android for its windows instead.
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
import {
  APP,
  adb,
  allowNotifications,
  check,
  clearLog,
  find,
  openSettings,
  picture,
  restart,
  runTests,
  saved,
  shell,
  size,
  sleep,
  test,
  touch,
  touchBelow,
  until,
  waitFor,
} from './phone.mjs'

// It installs and removes apps with the names of real ones.
if (!adb('get-serialno').startsWith('emulator-')) throw new Error('Only for an emulator')

const TIKTOK = 'com.zhiliaoapp.musically'
const WHATSAPP = 'com.whatsapp'
const LINK = 'https://www.tiktok.com/@maker/video/7300000000000000001'
const SERVICE = `${APP}/app.grabmux.button.ButtonService`
const LINE = /^Button over other apps/

const here = import.meta.dirname
const install = (app) =>
  execFileSync('bash', [join(here, 'stand-in.sh'), app, join(here, 'StandIn.java')], {
    stdio: 'inherit',
  })
const inFront = () =>
  /(?:topResumedActivity|mResumedActivity|ResumedActivity).*?\s(\S+\/\S+)/.exec(
    shell('dumpsys activity activities'),
  )?.[1] ?? ''
const isPanelOpen = () => inFront().includes('ShareActivity')
/** Where a window with this name is, or null while there is none. */
function windowOf(name) {
  const part = shell('dumpsys window windows')
    .split(/^ {2}Window #/m)
    .find((text) => new RegExp(`^\\d+ Window\\{\\S+ \\S+ ${name}\\}`).test(text))
  const edges = part && /\b(?:mF|f)rame=\[(-?\d+),(-?\d+)\]\[(-?\d+),(-?\d+)\]/.exec(part)
  if (!edges) return null
  const [left, top, right, bottom] = edges.slice(1).map(Number)
  return { x: (left + right) >> 1, y: (top + bottom) >> 1 }
}
const button = () => windowOf('Grabmux button')
async function isThere() {
  try {
    await until(() => button() !== null, 'the button is there', 20)
  } catch (error) {
    // What Android says about the service, the windows and what went wrong.
    const said = [
      ...(shell('dumpsys accessibility').match(/^.*(?:services:|Service\[|Enabled|Binding).*$/gm) ??
        []),
      ...(shell('dumpsys window windows').match(/^ {2}Window #.*$/gm) ?? []),
      ...(adb('logcat', '-d').match(/^.*(?:ButtonService|AccessibilityManagerS).*$/gm) ?? []).slice(
        -20,
      ),
      `In front: ${inFront()}`,
    ]
    throw new Error([error.message, ...said].join('\n'), { cause: error })
  }
}
const isGone = () => until(() => button() === null, 'the button is gone', 20)
const tap = () => {
  const { x, y } = button()
  shell(`input tap ${x} ${y}`)
}
const openApp = (app = TIKTOK, mode = 'usual') =>
  shell(`am start -W -n ${app}/standin.StandIn --es mode ${mode} --es link '${LINK}'`)
const openOther = () => shell('am start -W -a android.settings.SETTINGS')
const pressed = () =>
  [...adb('logcat', '-d', '-s', 'StandIn:I').matchAll(/pressed (.+)/g)].map(([, name]) =>
    name.trim(),
  )
/** What Android's own page does once the user has agreed there. */
function give(isGiven) {
  const list = 'secure enabled_accessibility_services'
  shell(isGiven ? `settings put ${list} ${SERVICE}` : `settings delete ${list}`)
  shell(`settings put secure accessibility_enabled ${isGiven ? 1 : 0}`)
}
async function begin(mode) {
  // Nothing may be left of the test before, like an open list with Copy link.
  shell(`am force-stop ${TIKTOK}`)
  openApp(TIKTOK, mode)
  await isThere()
  await clearLog()
}

allowNotifications()

test('is off at first, and leads to Android once an app was picked', async () => {
  install(TIKTOK)
  await restart()
  await openSettings(LINE)
  picture('button-off')
  await touchBelow('TikTok')
  check(!find('Facebook'), 'It offers an app that is not there')
  await touchBelow('Turn on in Android')
  await until(() => inFront().startsWith('com.android.settings'), "Android's page", 20)
  picture('button-in-android')
  openApp()
  await sleep(3000)
  check(button() === null, 'The button is there before anybody turned it on')
})

test('stands over the picked app only, and not on the lock screen', async () => {
  give(true)
  openApp()
  await isThere()
  picture('button-over-app')
  openOther()
  await isGone()
  openApp()
  await isThere()
  shell('input keyevent KEYCODE_SLEEP')
  await isGone()
  shell('input keyevent KEYCODE_WAKEUP')
  shell('wm dismiss-keyguard')
  await isThere()
})

test('finds the link with one tap and opens the panel, and saves nothing', async () => {
  const before = saved().length
  await begin()
  const start = Date.now()
  tap()
  await until(isPanelOpen, 'the panel', 30)
  console.log(`     the panel is open after ${Date.now() - start} ms`)
  check(pressed().join() === 'Share,Copy link', `Pressed: ${pressed()}`)
  await isGone()
  await waitFor(/^Later/, 60)
  picture('button-panel')
  check(saved().length === before, 'Something was saved')
  await touch('Close')
  await until(() => inFront().startsWith(TIKTOK), 'the app is in front again', 20)
})

test('takes two taps in a row as one', async () => {
  await begin()
  const { x, y } = button()
  shell(`input tap ${x} ${y}; input tap ${x} ${y}`)
  await until(isPanelOpen, 'the panel', 30)
  await waitFor(/^Later/, 60)
  check(pressed().join() === 'Share,Copy link', `Pressed: ${pressed()}`)
  await touch('Close')
})

test('says to use Share when it finds no link, and presses nothing else', async () => {
  // The link of the test before is still in the clipboard, and is not taken again.
  for (const [mode, expected] of [
    ['silent', 'Share,Copy link'],
    ['empty', ''],
    ['writing', ''],
  ]) {
    await begin(mode)
    tap()
    await until(() => windowOf('Grabmux button says') !== null, `the sentence for "${mode}"`, 20)
    picture(`button-no-link-${mode}`)
    check(pressed().join() === expected, `Pressed with "${mode}": ${pressed()}`)
    check(!isPanelOpen(), `The panel is open with "${mode}"`)
    await until(() => windowOf('Grabmux button says') === null, 'the sentence goes', 20)
  }
})

test('moves with a finger and keeps its place, also on a turned phone', async () => {
  await begin()
  const from = button()
  const { width, height } = size()
  const to = { x: Math.round(width * 0.1), y: Math.round(height * 0.7) }
  shell(`input swipe ${from.x} ${from.y} ${to.x} ${to.y} 800`)
  const isNear = (place) =>
    place && Math.abs(place.x - to.x) < width * 0.12 && Math.abs(place.y - to.y) < height * 0.06
  await until(() => isNear(button()), `it is at ${JSON.stringify(to)}`, 10)
  check(pressed().length === 0 && !isPanelOpen(), 'Moving it pressed something')
  openOther()
  await isGone()
  openApp()
  await isThere()
  check(isNear(button()), `It came back at ${JSON.stringify(button())}`)
  shell('settings put system accelerometer_rotation 0')
  shell('settings put system user_rotation 1')
  try {
    const isInside = () => {
      const [place, turned] = [button(), size()]
      return turned.width > turned.height && place?.y < turned.height && place.x < turned.width
    }
    await until(isInside, 'it is on the turned screen', 20)
  } finally {
    shell('settings put system user_rotation 0')
  }
})

test('opens the page Statuses over WhatsApp', async () => {
  install(WHATSAPP)
  await restart()
  // Android takes the access from an app that was ended by force.
  give(true)
  await openSettings(LINE)
  await touchBelow('WhatsApp')
  openApp(WHATSAPP)
  await isThere()
  await clearLog()
  tap()
  await until(() => inFront().endsWith('.MainActivity'), 'Grabmux is in front', 30)
  await waitFor('Choose the folder', 30)
  check(pressed().length === 0, `Pressed: ${pressed()}`)
})

test('goes at once when Android takes the access away, and Settings says so', async () => {
  openApp()
  await isThere()
  give(false)
  await isGone()
  await restart()
  await openSettings(LINE)
  await waitFor('Turn on in Android', 20)
  for (const app of [TIKTOK, WHATSAPP]) adb('uninstall', app)
})

await runTests('button')
