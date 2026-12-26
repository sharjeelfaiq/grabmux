// The page Watch on a real Android: its player, its touches, and what stops it.
import {
  APP,
  adb,
  api,
  check,
  find,
  goHome,
  open,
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
  until,
  waitFor,
} from './phone.mjs'

/** Android's own list of what can be heard now. The screen itself changes all the time meanwhile. */
function isPlaying() {
  const process = shell(`pidof ${APP} || true`).trim()
  // Android 10 writes "--" between the two.
  return new RegExp(`/${process} (-- )?state:started`).test(shell('dumpsys audio'))
}
const plays = () => until(isPlaying, 'the video plays', 20)
const isSilent = () => until(() => !isPlaying(), 'the video is silent', 20)

/** Touches the picture at a part of its width, or holds it there. */
function touchPicture(share = 0.5, ms = 60) {
  const { width, height } = size()
  const place = `${Math.round(width * share)} ${Math.round(height * 0.4)}`
  shell(`input swipe ${place} ${place} ${ms}`)
}
/**
 * A slow virtual phone may see no speed in it, and hears of the last part of it only when the finger is
 * gone. So it is much longer than the half of the screen that Android then wants. It stays between the
 * title and the position, where a finger does something else.
 */
function swipe(way, share = 0.67, ms = 400) {
  const { width, height } = size()
  // On a phone held sideways, the position takes up more of the height.
  const start = width > height ? 0.76 : 0.84
  const end = Math.max(start - share, 0.17)
  const [low, high] = [Math.round(height * start), Math.round(height * end)]
  const [from, to] = way === 'up' ? [low, high] : [high, low]
  shell(`input swipe ${width >> 1} ${from} ${width >> 1} ${to} ${ms}`)
}
/** A short, quick one. When the virtual phone sees no speed in it, it is made again. */
async function flick(way) {
  for (let i = 0; i < 4 && !isPlaying(); i++) {
    swipe(way, 0.12, 120)
    await sleep(2000)
  }
}
/** Pauses, because the words of the screen can only be read while nothing moves on it. */
async function pausedOn(title) {
  await plays()
  touchPicture()
  await isSilent()
  await waitFor(title)
}

test('saves two videos to go through', async () => {
  for (const wants of ['', '/second']) {
    await restart(wants)
    await showClip()
    await pressDownload()
    await waitFor('Saved and checked', 90)
  }
})

test('reads the text of a saved video, and plays it from a time', async () => {
  await goHome()
  await touch('More: Local: second clip')
  await touch('Read the text: Local: second clip')
  await waitFor('Hello', 60)
  picture('text')
  await touch('Watch from 0:00')
  await pausedOn('Local: second clip')
  // The options of the player lead to it too.
  touchPicture(0.5, 900)
  await touch('Read the text')
  await waitFor('Hello', 60)
  shell('input keyevent KEYCODE_BACK')
  await waitFor('Options')
})

test('sorts a saved video into a collection, and shows only that one', async () => {
  await goHome()
  await touch('More: Local: second clip')
  await touch('Collections: Local: second clip')
  await touch('Name of a new collection')
  shell('input text Study')
  shell('input keyevent KEYCODE_ENTER')
  await waitFor('1 video')
  await touch('Done')
  await touch('Study')
  await waitFor('More: Local: second clip')
  picture('collection')
  await touch('Edit collections')
  await touch('Study: 1 video')
  await touch('Remove collection')
  await touch('Yes, remove collection')
  await goHome()
  await waitFor('More: Local: second clip')
})

test('plays a saved video, and goes on with a swipe', async () => {
  await goHome()
  await touch('Watch: Local: second clip')
  await plays()
  picture('watch-playing')
  await pausedOn('Local: second clip')
  check(find(/^0:0\d \/ 0:0\d$/), 'The position is not in view')
  picture('watch-paused')
  // Nothing comes before the first one.
  swipe('down')
  await waitFor('Local: second clip')
  swipe('up')
  await pausedOn('Local: clip')
  swipe('down')
  await pausedOn('Local: second clip')
  await flick('up')
  await pausedOn('Local: clip')
  await flick('down')
  await pausedOn('Local: second clip')
})

test('opens the options with a hold, and plays fast at an edge', async () => {
  touchPicture(0.5, 900)
  await waitFor('Only the video')
  picture('watch-options')
  await touch('2x')
  await touch('Only the video')
  await waitFor(/^Hold the middle/)
  check(!find('Options'), 'The buttons are still in view')
  shell('input keyevent KEYCODE_BACK')
  await waitFor('Options')
  // It plays from the moment on in which an edge is held.
  touchPicture(0.12, 1500)
  await plays()
  await pausedOn('Local: second clip')
})

test('goes on with the keys of a keyboard and the button on headphones', async () => {
  // After a touch, the first key only tells Android that there is a keyboard.
  const key = async (name) => {
    shell('input keyevent KEYCODE_TAB')
    await sleep(500)
    shell(`input keyevent ${name}`)
  }
  await key('KEYCODE_DPAD_DOWN')
  await pausedOn('Local: clip')
  await key('KEYCODE_DPAD_UP')
  await pausedOn('Local: second clip')
  await sleep(1500)
  shell('input keyevent KEYCODE_MEDIA_PLAY_PAUSE')
  await plays()
  await sleep(1500)
  shell('input keyevent KEYCODE_MEDIA_PLAY_PAUSE')
  await isSilent()
})

test('stops behind other apps, for a call and without headphones', async () => {
  touchPicture()
  await plays()
  shell('input keyevent KEYCODE_HOME')
  await isSilent()
  open()
  await sleep(3000)
  check(!isPlaying(), 'It went on without being asked')
  await waitFor('Local: second clip')

  touchPicture()
  await plays()
  // As Android tells it when headphones are pulled out.
  shell('su 0 am broadcast -a android.media.AUDIO_BECOMING_NOISY')
  await isSilent()

  touchPicture()
  await plays()
  adb('emu', 'gsm', 'call', '5551234')
  try {
    await isSilent()
  } finally {
    adb('emu', 'gsm', 'cancel', '5551234')
  }
  await waitFor('Local: second clip')
})

test('fits a phone held sideways and large letters', async () => {
  const turn = (way) => {
    shell('settings put system accelerometer_rotation 0')
    shell(`settings put system user_rotation ${way}`)
    if (api < 31) shell(`wm set-user-rotation lock ${way}`)
  }
  try {
    turn(1)
    await sleep(3000)
    await waitFor('Local: second clip')
    picture('watch-sideways')
    swipe('up')
    await pausedOn('Local: clip')
  } finally {
    turn(0)
  }
  await sleep(3000)
  await waitFor('Local: clip')
  try {
    shell('settings put system font_scale 1.3')
    await sleep(3000)
    await waitFor('Options')
    picture('watch-large-letters')
  } finally {
    shell('settings put system font_scale 1.0')
  }
  await sleep(2000)
  shell('input keyevent KEYCODE_BACK')
  await waitFor('Watch: Local: clip')
})

await runTests('watch')
