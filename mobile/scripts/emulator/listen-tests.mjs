// Saved sound on a real Android: it goes on behind other apps and with the screen off, the lock screen
// has it, and a call pauses it. The two sounds are silent ones of tests/device/talks.ts.
import {
  adb,
  api,
  check,
  find,
  goHome,
  open,
  picture,
  restart,
  runTests,
  shell,
  sleep,
  test,
  touch,
  until,
  waitFor,
} from './phone.mjs'
import { isPlaying, isSilent, plays } from './playing.mjs'

/** What Android shows on the lock screen and sends to headphones. */
const lockScreen = () => shell('dumpsys media_session')
const hasOnLockScreen = (title) =>
  until(() => lockScreen().includes(`description=${title}`), `${title} on the lock screen`, 30)
/** The buttons of the lock screen and of headphones. Android 10 has another command for them. */
const media = (what) =>
  shell(api < 30 ? `media dispatch ${what}` : `cmd media_session dispatch ${what}`)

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

await runTests('listen')
