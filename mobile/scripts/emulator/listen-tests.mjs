// Saved sound on a real Android: it goes on behind other apps and with the screen off, the lock screen
// has it, and a call pauses it. The two sounds are silent ones of tests/device/talks.ts.
import {
  APP,
  adb,
  api,
  check,
  find,
  goHome,
  open,
  openSettings,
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
import { isPlaying, isSilent, plays } from './playing.mjs'
import { placeOf } from './swiping.mjs'

/** A finger on the title of the line, by so many parts of the screen. */
function swipeLine(title, x, y, ms) {
  const { width, height } = size()
  const from = placeOf(`Show player: ${title}`)
  const to = { x: Math.round(from.x + width * x), y: Math.round(from.y + height * y) }
  shell(`input swipe ${from.x} ${from.y} ${to.x} ${to.y} ${ms}`)
}

/** What Android shows on the lock screen and sends to headphones. */
const lockScreen = () => shell('dumpsys media_session')
const hasOnLockScreen = (title) =>
  until(() => lockScreen().includes(`description=${title}`), `${title} on the lock screen`, 30)
/**
 * The buttons of the lock screen and of headphones. The command for them of Android 10 does not say who
 * sends it, which never happens on a real phone and ends the app. So there it is the key itself.
 */
const media = (what) =>
  shell(
    api < 30
      ? `input keyevent KEYCODE_MEDIA_${what.toUpperCase()}`
      : `cmd media_session dispatch ${what}`,
  )

test('plays saved sound, with a line at the bottom and a large view', async () => {
  await restart('/talks')
  await goHome()
  await touch('Play: Long talk')
  await plays()
  await hasOnLockScreen('Long talk')
  await touch('Pause')
  await isSilent()
  picture('listen-line')
  await touch('Show player: Long talk')
  await waitFor('Forward 15 seconds')
  picture('listen-large')
  await touch('Forward 15 seconds')
  await until(() => find(/^0:(1[5-9]|[2-5]\d) \/ 12:00$/), 'It went forward', 10)
  await touch('Close')
})

test('opens the large view with a pull up, and leaves it closed when the finger lets go early', async () => {
  await waitFor('Show player: Long talk')
  swipeLine('Long talk', 0, -0.1, 2000)
  await sleep(1500)
  check(!find('Forward 15 seconds'), 'It opened too early')
  // The finger stays on the screen for the picture.
  const { height } = size()
  const { x, y } = placeOf('Show player: Long talk')
  shell(
    `input swipe ${x} ${y} ${x} ${Math.round(y - height * 0.5)} 6000 > /dev/null 2>&1 & sleep 4`,
  )
  picture('listen-half-pulled')
  await waitFor('Forward 15 seconds')
  await sleep(3000)
  check(find('Forward 15 seconds'), 'It did not stay open')
  picture('listen-pulled')
  const { left, right, top } = find('Close').box
  const down = { x: (left + right) >> 1, y: top + 20 }
  shell(`input swipe ${down.x} ${down.y} ${down.x} ${height - 60} 700`)
  await until(() => !find('Forward 15 seconds'), 'the large view has gone', 20)
  await waitFor('Show player: Long talk')
})

test('goes to the sound beside it with a swipe on the line, and leaves the page where it is', async () => {
  swipeLine('Long talk', -0.4, 0, 400)
  await sleep(1500)
  check(find('Show player: Long talk'), 'The last one went on to another one')
  await openSettings()
  await waitFor('Back')
  // The same swipe on the page itself would go one step back.
  swipeLine('Long talk', 0.4, 0, 400)
  // It lasts twelve seconds, and a look at the screen can take longer while something plays.
  await hasOnLockScreen('Short note')
  // A single look can find nothing while something plays.
  await waitFor('Back', 30)
  await touch('Back')
})

test('goes on with the screen off and behind other apps, from one to the next', async () => {
  await touch('Play: Short note')
  await plays()
  shell('input keyevent KEYCODE_HOME')
  await sleep(2000)
  check(isPlaying(), 'It stopped behind another app')
  shell('input keyevent KEYCODE_SLEEP')
  try {
    // The first one lasts twelve seconds. The page sleeps meanwhile, so the player has to go on by itself.
    await hasOnLockScreen('Long talk')
    await plays()
    // Android 10 loses the first half of such a key while the screen is off. So it is the lock screen there.
    if (api < 30) shell('input keyevent KEYCODE_WAKEUP')
    await sleep(1000)
    media('pause')
    await isSilent()
    media('previous')
    media('play')
    await hasOnLockScreen('Short note')
    await plays()
    media('next')
    await hasOnLockScreen('Long talk')
    await plays()
    shell('input keyevent KEYCODE_WAKEUP')
    await sleep(2000)
    picture('listen-lock-screen')
  } finally {
    shell('input keyevent KEYCODE_WAKEUP')
    shell('wm dismiss-keyguard')
  }
  open()
  await waitFor('Show player: Long talk')
})

test('waits during a call, and stops without headphones', async () => {
  adb('emu', 'gsm', 'call', '5551234')
  try {
    await isSilent()
  } finally {
    adb('emu', 'gsm', 'cancel', '5551234')
  }
  // Android gives the sound back after the call.
  await plays()
  // As Android tells it when headphones are pulled out.
  shell('su 0 am broadcast -a android.media.AUDIO_BECOMING_NOISY')
  await isSilent()
  await sleep(3000)
  check(!isPlaying(), 'It went on without being asked')
})

test('leaves out a file that is gone, and says so', async () => {
  shell("rm '/sdcard/Download/Grabmux/Short note.wav'")
  await touch('Show player: Long talk')
  await touch('The one before')
  await hasOnLockScreen('Long talk')
  await plays()
  // Android 10 describes no screen on which the time goes on.
  media('pause')
  await isSilent()
  await until(() => find(/^Left out, because .*: Short note$/), 'a note about the file', 20)
  picture('listen-left-out')
  await touch('Close')
  await touch('Stop listening')
  await isSilent()
  await until(() => !find('Listening'), 'the line is gone', 10)
  check(!lockScreen().includes('description=Long talk'), 'It is still on the lock screen')
})

test('a press on headphones after Android has ended the app does no harm', async () => {
  await touch('Play: Long talk')
  await plays()
  shell('input keyevent KEYCODE_HOME')
  await sleep(2000)
  shell(`su 0 kill -9 $(pidof ${APP})`)
  await isSilent()
  shell('input keyevent KEYCODE_MEDIA_PLAY')
  // Android waits up to ten seconds before it ends a service that shows no notification. It then stands
  // in the log, which runTests looks through.
  await sleep(13000)
  check(!isPlaying(), 'It plays without the app')
  open()
  await waitFor('Play: Long talk', 30)
})

await runTests('listen')
