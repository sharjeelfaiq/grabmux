// A link from the share menu of another app: the panel above that app, and what is left of it afterwards.
import {
  APP,
  LINK,
  allowNotifications,
  check,
  control,
  find,
  isWorking,
  look,
  openSettings,
  picture,
  press,
  pressDownload,
  restart,
  runTests,
  saved,
  scrollTo,
  share,
  shell,
  size,
  sleep,
  test,
  touch,
  until,
  waitFor,
  waitStill,
} from './phone.mjs'

/** Only the panel has it, and only once the video was read. */
const LATER = /^Later/
/** What the panel says about the other links of these tests. */
const OTHER_LINK = /^This video has to be paid for/
/** Every Android has it, and it stands for the app that somebody shares from. */
const OTHER = 'com.android.settings'
const PANEL = 'ShareActivity'
const SETTING = 'Show a small panel when sharing'
/** The screen that gets the touches. */
const inFront = () =>
  /(?:topResumedActivity|mResumedActivity|ResumedActivity).*?\s(\S+\/\S+)/.exec(
    shell('dumpsys activity activities'),
  )?.[1] ?? ''
const isBack = () => until(() => inFront().startsWith(OTHER), 'the other app is in front', 20)
async function openOther() {
  shell(`am start -W -a android.settings.SETTINGS`)
  await isBack()
}
/** Opens the other app and shares from there. */
async function shareFrom(text = `Look at this ${LINK}?si=abc`, wanted = LATER) {
  await openOther()
  share(text)
  await waitStill(wanted, 60)
  check(inFront().includes(PANEL), `In front: ${inFront()}`)
}
const endApp = () => shell(`am force-stop ${APP}`)

allowNotifications()

test('saves a link above the other app while Grabmux was closed', async () => {
  endApp()
  const before = saved().length
  await shareFrom()
  picture('share-choose')
  // The other app is not hidden, only darker.
  check(/visible=true|mVisible=true/.test(shell('dumpsys activity activities')), 'Nothing is seen')
  check(saved().length === before && !isWorking(), 'Something started without a press')
  await pressDownload()
  await waitFor(/^(Saving|Saved)/, 60)
  picture('share-saving')
  await until(() => saved().length === before + 1, 'the saved video', 120)
  await waitFor('Saved and checked', 20)
  await touch('Close')
  await isBack()
})

/** Longer than somebody needs to read what it says. */
const LONG_MS = 12_000
const staysOpen = async (when) => {
  await sleep(LONG_MS)
  check(inFront().includes(PANEL), `The panel has closed by itself ${when}`)
}

test('stays after Download until the user closes it, with a small and a slow video', async () => {
  // As on most phones. The other tests ask Android for more time to act.
  shell('settings put secure accessibility_interactive_ui_timeout_ms 0')
  try {
    let before = saved().length
    await shareFrom()
    await pressDownload()
    await until(() => saved().length === before + 1, 'the small video', 120)
    await staysOpen('after a small video')
    await waitFor('Saved and checked', 20)
    await touch('Close')
    await isBack()

    before = saved().length
    await shareFrom()
    await control('slow=900')
    await pressDownload()
    await waitFor(/^Saving/, 60)
    await staysOpen('during a slow video')
    check(saved().length === before, 'The video was not slow')
    picture('share-slow')
    // The screen goes off and on again, and the panel still knows how far it is.
    shell('input keyevent KEYCODE_SLEEP')
    await sleep(2000)
    shell('input keyevent KEYCODE_WAKEUP')
    shell('wm dismiss-keyguard')
    await waitFor(/^(Saving|Saved)/, 60)
    await touch('Close')
    await isBack()
    await until(() => saved().length === before + 1, 'the slow video after the panel closed', 180)
  } finally {
    await control('')
    shell('settings put secure accessibility_interactive_ui_timeout_ms 600000')
  }
})

test('leaves nothing behind when it is closed', async () => {
  const before = saved().length
  const { width, height } = size()
  const ways = {
    'its button': () => touch('Close'),
    'the way back': () => shell('input keyevent KEYCODE_BACK'),
    'a press beside it': () => shell(`input tap ${width >> 1} ${Math.round(height * 0.12)}`),
    'a pull': () =>
      shell(`input swipe ${width >> 1} ${height >> 1} ${width >> 1} ${height - 20} 200`),
  }
  for (const [name, close] of Object.entries(ways)) {
    await shareFrom()
    await close()
    await until(() => !inFront().includes(PANEL), `it closes with ${name}`, 15)
    await isBack()
  }
  check(saved().length === before && !isWorking(), 'Something was saved')
  check(!shell('dumpsys activity recents').includes(PANEL), 'It is in the list of open apps')
})

test('leaves the whole app as it was', async () => {
  await restart()
  await openSettings('App')
  await scrollTo(SETTING)
  await shareFrom()
  await touch('Close')
  await isBack()
  shell(`am start -W -n ${APP}/.MainActivity`)
  await waitFor(SETTING, 20)
})

test('takes several links one after the other', async () => {
  const before = saved().length
  await openOther()
  // Android can hand over links in another order when they come within half a second. Then the panel shows
  // another one of them, and they are shared again. That there is no panel stays a fault.
  for (let tries = 1; ; tries++) {
    for (let i = 0; i < 3; i++) share(`https://youtu.be/othervid_0${i}`)
    share(LINK)
    await until(() => find(LATER) ?? find(OTHER_LINK), 'one panel is there', 60)
    if (find(LATER)) break
    check(tries < 3, 'It never shows the last link')
    await touch('Close')
    await isBack()
  }
  await waitStill(LATER, 60)
  const open = shell('dumpsys activity activities').match(/\* Hist .*ShareActivity/g) ?? []
  check(open.length === 1, `${open.length} panels are open`)
  await touch(LATER)
  await waitFor(/^It waits in the queue/, 30)
  await touch('Close')
  await isBack()
  check(saved().length === before && !isWorking(), 'Later has started it')
})

test('says what is wrong with a text, and where a list goes on', async () => {
  await shareFrom('What a nice day', 'No video in this link')
  picture('share-no-link')
  await touch('Close')
  await isBack()
  const list = 'https://www.youtube.com/playlist?list=PLrAXtmErZgOeiKm4sgNOknGvNjby9efdf'
  await shareFrom(list, 'A list of videos')
  await touch('Open Grabmux')
  await waitFor('Local list', 60)
  check(inFront().endsWith('.MainActivity'), `In front: ${inFront()}`)
})

test('keeps what was chosen when it goes on in the whole app', async () => {
  await restart('?unhurried')
  await shareFrom()
  // The panel turns with the phone and still shows the same video.
  shell('settings put system accelerometer_rotation 0')
  shell('settings put system user_rotation 1')
  try {
    await waitStill(LATER, 30)
    picture('share-on-its-side')
  } finally {
    shell('settings put system user_rotation 0')
  }
  await waitStill(LATER, 30)
  await touch('Close')
  await isBack()
})

/** Its words are beside it and only unfold what it means. The switch has the same name, and is the last one with it. */
async function turnPanel() {
  await openSettings('App')
  await scrollTo(SETTING)
  const line = () => look().findLast(({ words }) => words.includes(SETTING))
  const { box, isOn } = line()
  press(box)
  // It turns once the app has kept it.
  await until(() => line()?.isOn === !isOn, 'the switch turns', 20)
}

test('opens the whole app when the user wants that', async () => {
  await restart()
  await turnPanel()
  await openOther()
  share(LINK)
  await waitStill('Audio only', 60)
  check(inFront().endsWith('.MainActivity'), `In front: ${inFront()}`)
  await turnPanel()
  await shareFrom()
  await touch('Close')
})

test('is there soon', async () => {
  for (const [name, prepare] of [
    ['closed', endApp],
    ['open', () => restart()],
  ]) {
    let took
    // Android measures nothing while it still counts the start of the other app.
    for (let tries = 0; tries < 3 && !took; tries++) {
      await prepare()
      await openOther()
      shell('logcat -c')
      share(LINK)
      await waitStill(LATER, 60)
      took = /Fully drawn .*ShareActivity: \+(\S+)/.exec(shell('logcat -d'))?.[1]
      await touch('Close')
    }
    check(took, 'Android did not measure it')
    console.log(`     the panel after ${took}, Grabmux was ${name}`)
  }
})

test('asks for the permission before the first download', async () => {
  shell(`pm clear ${APP}`)
  allowNotifications()
  await shareFrom(LINK, 'I understand')
  check(!find('Download'), 'It could be saved before')
  picture('share-first')
  await touch('I understand')
  await waitFor(LATER, 30)
  await touch('Close')
  await sleep(500)
  await control('')
})

await runTests('share')
