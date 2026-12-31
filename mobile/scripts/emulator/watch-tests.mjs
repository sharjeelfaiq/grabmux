// The page Watch on a real Android: its player, its touches, and what stops it.
import { pinch, tapTwiceAt } from './fingers.mjs'
import {
  adb,
  api,
  check,
  closeOptions,
  find,
  goHome,
  look,
  open,
  openOption,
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
  touchBelow,
  until,
  waitFor,
  waitStill,
} from './phone.mjs'
import { filmed, isPlaying, isSilent, plays, staysSilent, swipe } from './playing.mjs'
import { pressEnter, typeInto } from './typing.mjs'

/** Touches the picture at a part of its width, or holds it there. */
function touchPicture(share = 0.5, ms = 60) {
  const { width, height } = size()
  const place = `${Math.round(width * share)} ${Math.round(height * 0.4)}`
  shell(`input swipe ${place} ${place} ${ms}`)
}
/** A short, quick one. When the virtual phone sees no speed in it, it is made again. */
async function flick(way) {
  for (let i = 0; i < 4 && !isPlaying(); i++) {
    swipe(way, 0.12, 120)
    await sleep(2000)
  }
}
/**
 * Pauses, because the words of the screen can only be read while nothing moves on it. A touch while the page is still on
 * its way only stops the page, so it is made again like a person would.
 */
async function pausedOn(title) {
  await plays()
  let isPaused = false
  for (let i = 0; i < 3 && !isPaused; i++) {
    touchPicture()
    for (let k = 0; k < 12 && !isPaused; k++) isPaused = await staysSilent()
  }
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
  await waitStill('Name of a new collection')
  await typeInto('Name of a new collection', 'Study')
  await pressEnter(() => find('1 video'))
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

test('marks a favourite while it plays, and shares it', async () => {
  await goHome()
  await touch('Watch: Local: second clip')
  await pausedOn('Local: second clip')
  const { box, isOn } = await waitFor('Favourite')
  check(!isOn, 'It is a favourite already')
  // Beside the heart, holding plays as everywhere at the edge.
  const beside = `${box.left - 30} ${(box.top + box.bottom) >> 1}`
  shell(`input swipe ${beside} ${beside} 1500`)
  await plays()
  shell(`input tap ${(box.left + box.right) >> 1} ${(box.top + box.bottom) >> 1}`)
  await sleep(1000)
  check(isPlaying(), 'The heart has paused the video')
  await pausedOn('Local: second clip')
  check(find('Favourite').isOn, 'The heart is not filled')
  picture('watch-favourite')
  await touch('Share')
  await until(
    () => /ChooserActivity|ResolverActivity/.test(shell('dumpsys activity activities')),
    "Android's page for sharing",
    20,
  )
  await sleep(2000)
  picture('watch-shared')
  shell('input keyevent KEYCODE_BACK')
  await waitFor('Favourite')
  shell('input keyevent KEYCODE_BACK')

  await touch('Favourites')
  await waitFor('Watch: Local: second clip, favourite')
  check(!find('More: Local: clip'), 'It shows more than the favourites')
  picture('favourites')
  await touch('More: Local: second clip')
  await touch('Remove from favourites: Local: second clip')
  // An empty list stays while it is chosen. The line goes away with the next choice.
  await waitFor('Nothing is in this collection yet. Choose what belongs in it.')
  await touch('Everything')
  await waitFor('Watch: Local: second clip')
  check(!find('Favourites'), 'The line is still there')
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

test('lets the title and the buttons leave, and brings them back with a touch at the top', async () => {
  const wait = (ms) => shell(`settings put secure accessibility_interactive_ui_timeout_ms ${ms}`)
  try {
    wait(0)
    touchPicture()
    await plays()
    await sleep(6000)
    picture('watch-alone')
    // The film moves all the time, so what is in view is read only after a pause. A touch at the top does not pause.
    wait(600_000)
    const { width, height } = size()
    shell(`input tap ${width >> 1} ${Math.round(height * 0.06)}`)
    await sleep(1500)
    check(isPlaying(), 'The touch has paused the video')
    picture('watch-back')
  } finally {
    wait(600_000)
  }
  await pausedOn('Local: second clip')
})

/** Where the video is and how long it is, in seconds. Both are shorter than ten here. */
async function position() {
  const { words } = await waitFor(/^0:0\d \/ 0:0\d$/)
  const [, now, all] = /0:0(\d) \/ 0:0(\d)/.exec(words.join(' '))
  return { now: Number(now), all: Number(all) }
}
test('marks a favourite with two taps in the middle and at the side, and plays on', async () => {
  const { width, height } = size()
  for (const share of [0.5, 0.12]) {
    let isMarked = false
    // When the virtual phone is too slow for two quick taps, they pause and play, and are made again.
    for (let i = 0; i < 6 && !isMarked; i++) {
      if (!isPlaying()) touchPicture()
      await plays()
      tapTwiceAt({ x: width * share, y: height * 0.4 })
      if (i === 0) picture(`watch-heart-${share === 0.5 ? 'middle' : 'side'}`)
      await sleep(1500)
      const isOn = isPlaying()
      await pausedOn('Local: second clip')
      isMarked = isOn && find('Favourite').isOn
    }
    check(isMarked, 'The two taps did not count')
    // Two more would leave it as it is, and only the button takes it back.
    await touch('Favourite')
    await sleep(1000)
    check(!find('Favourite').isOn, 'The button did not take it back')
  }
})

test('shows the picture while the line is dragged', async () => {
  const { left, right, top, bottom } = (await waitFor(/^Position(,|$)/)).box
  const y = (top + bottom) >> 1
  const at = (part) => Math.round(left + (right - left) * part)
  filmed('watch-drag', `input swipe ${at(0.1)} ${y} ${at(0.6)} ${y} 6000`)
  await sleep(1500)
  check(!isPlaying(), 'It plays, although it was paused')
  const { now, all } = await position()
  check(Math.abs(now - all * 0.6) <= 2, `It is at ${now} of ${all}`)
})

test('fills the screen with two fingers, and shows the picture whole again', async () => {
  const isFilled = async () => {
    await touch('Options')
    await waitStill('Only the video')
    const { isOn } = look().find(
      ({ words, type }) => words.includes('Fill the screen') && !type.endsWith('TextView'),
    )
    await touch('Close')
    return isOn
  }
  const before = await isFilled()
  picture('watch-pinch-before')
  pinch(before ? 0.7 : 0.2, before ? 0.2 : 0.7)
  await sleep(1500)
  picture('watch-pinch-one')
  check((await isFilled()) !== before, 'The fingers changed nothing')
  pinch(before ? 0.2 : 0.7, before ? 0.7 : 0.2)
  await sleep(1500)
  picture('watch-pinch-other')
  check((await isFilled()) === before, 'The fingers did not bring it back')
  await waitFor('Local: second clip')
  check(!isPlaying(), 'The fingers have pressed something')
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
  // After a call the video goes on by itself, and Android reads no words while something moves.
  await sleep(3000)
  if (isPlaying()) touchPicture()
  await isSilent()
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

/** Reads the screen in a pause, at another second each time. */
async function says(words) {
  for (let i = 0; i < 10; i++) {
    await pausedOn('Local: clip')
    if (find(words)) return
    touchPicture()
  }
  check(false, `It does not say: ${words}`)
}

test('shows subtitles beside a video and inside it', async () => {
  for (const place of ['Files beside it', 'Inside the video']) {
    await restart()
    await showClip()
    await openOption(/^Subtitles: /)
    await touchBelow('English')
    await touchBelow(place)
    await closeOptions()
    await pressDownload()
    await waitFor('Saved and checked', 90)
    await goHome()
    await touch('Watch: Local: clip')
    if (place === 'Files beside it') {
      await pausedOn('Local: clip')
      touchPicture(0.5, 900)
      await touchBelow('English')
      shell('input keyevent KEYCODE_BACK')
      await waitFor('Options')
      touchPicture()
    }
    // The choice counts for the next video too.
    await says('Hello')
    picture(`watch-subtitles-${place === 'Inside the video' ? 'inside' : 'beside'}`)
    shell('input keyevent KEYCODE_BACK')
  }
})

await runTests('watch')
