// The functions of the desktop app, one by one. The numbers are in docs/android/requirements.md.
import { readFileSync } from 'node:fs'
import {
  APP,
  LINK,
  adb,
  addToQueue,
  api,
  check,
  closeOptions,
  control,
  emptyQueue,
  find,
  alarms,
  isWorking,
  look,
  openLink,
  open,
  openDownloads,
  openOption,
  openSettings,
  picture,
  press,
  pressDownload,
  restart,
  runTests,
  saved,
  saveToFolder,
  scroll,
  share,
  shell,
  showClip,
  sleep,
  test,
  touch,
  touchBelow,
  touchInMenu,
  until,
  waitFor,
  waitStill,
} from './phone.mjs'

const appInfo = readFileSync(new URL('../../../shared/src/app-info.ts', import.meta.url), 'utf8')
/** The button for the form on GitHub, see shared/src/facts/problems/reports.ts. */
const GITHUB_FORM = /REPORT_PAGE: string = ''/.test(appInfo)
  ? 'Open the feedback form'
  : 'Use GitHub instead'

test('saves only the sound', async () => {
  await restart()
  const before = saved()
  await showClip()
  await touch(/^Audio only/)
  await pressDownload()
  await waitFor('Saved and checked', 90)
  const [file] = saved().filter((name) => !before.includes(name))
  check(/\.(webm|opus|m4a)$/.test(file), `Saved as ${file}`)
})

test('opens and shares the saved video, and opens its folder and the feedback form', async () => {
  // Android's log tells what the app asked for, whichever apps this phone has.
  const asked = () =>
    adb('logcat', '-d')
      .split('\n')
      .filter((line) => / START u0 /.test(line))
  const press = async (label, expected) => {
    const before = asked().length
    await touchBelow(label)
    await until(
      () =>
        asked()
          .slice(before)
          .some((line) => expected.test(line)),
      `${label}: ${expected}`,
      20,
    )
    await sleep(2500)
    picture(`pressed-${label.toLowerCase().replaceAll(' ', '-')}`)
    // Some of these apps have several pages of their own.
    shell(`am start -n ${APP}/.MainActivity`)
    await sleep(1000)
  }
  await press('Share', /act=android\.intent\.action\.CHOOSER/)
  await touch('More: Local: clip')
  await press('Open in another app', /act=android\.intent\.action\.VIEW .*typ=(audio|video)\//)
  await touch('More: Local: clip')
  await press(
    'Show in folder',
    /act=android\.intent\.action\.VIEW .*typ=vnd\.android\.document\/directory/,
  )
  await openSettings(/^Feedback/)
  await press(GITHUB_FORM, /act=android\.intent\.action\.VIEW dat=https:\/\/github\.com/)
})

test('saves subtitles beside the video', async () => {
  const before = saved()
  await showClip()
  await openOption(/^Subtitles: /)
  await touchBelow('English')
  picture('subtitles')
  await closeOptions()
  await pressDownload()
  await waitFor('Saved and checked', 90)
  await waitFor(/^Subtitles beside the video: English/)
  const files = saved().filter((name) => !before.includes(name))
  check(files.length === 2, `Saved: ${files.join(', ')}`)
  const [text, video] = files.sort(
    (a, b) => Number(b.endsWith('.srt')) - Number(a.endsWith('.srt')),
  )
  check(/\.en\.srt$/.test(text) && /\.mp4$/.test(video), `Saved: ${files.join(', ')}`)
})

test('saves an MKV file in the best quality with subtitles inside', async () => {
  // The app remembers the choices of the last test for the same link.
  await restart()
  const before = saved()
  await showClip()
  await touch(/^Best, /)
  await openOption(/^File type: /)
  await touch('MKV')
  await touch('Done')
  await touchBelow(/^Subtitles: /)
  await touchBelow('English')
  picture('subtitles-mkv')
  await touchBelow('Inside the video')
  await closeOptions()
  await pressDownload()
  await waitFor('Saved and checked', 90)
  await waitFor(/^Subtitles inside the video: English/)
  const files = saved().filter((name) => !before.includes(name))
  check(files.length === 1 && files[0].endsWith('.mkv'), `Saved: ${files.join(', ')}`)
})

test('saves in a folder that the person chose, and says when it is gone', async () => {
  const folder = '/sdcard/Download/Chosen'
  shell(`rm -rf ${folder}; mkdir -p ${folder}`)
  const files = () => shell(`ls ${folder} 2>/dev/null || true`).split(/\r?\n/).filter(Boolean)
  await restart()
  await saveToFolder('Chosen')
  const before = saved().length
  await showClip()
  await openOption(/^Subtitles: /)
  await touchBelow('English')
  await closeOptions()
  await pressDownload()
  await waitFor('Saved and checked', 90)
  check(
    files().some((name) => name.endsWith('.mp4')),
    `In the folder: ${files().join(', ')}`,
  )
  check(
    files().some((name) => name.endsWith('.en.srt')),
    `In the folder: ${files().join(', ')}`,
  )
  check(saved().length === before, 'It is in Downloads as well')

  shell(`rm -rf ${folder}`)
  await restart()
  await openSettings(/^Save to/)
  await waitFor('This folder was not found. Choose another one.', 20)
  picture('folder-gone')
  await touch('Use Downloads')
  await waitFor('Downloads/Grabmux', 10)
})

test('stops a download, keeps its files and goes on from them after a restart', async () => {
  const before = saved().length
  await showClip()
  await control('stalls=1')
  await pressDownload()
  await waitFor(/^[1-9]\d?%$/, 60)
  await touchBelow(/^Cancel(:|$)/)
  picture('stop-question')
  await touch('Stop and keep files')
  await restart()
  await openDownloads()
  await touchBelow(/^Unfinished downloads/)
  await touchBelow(/^Continue: Local: clip/)
  await waitFor('Saved and checked', 90)
  check(saved().length === before + 1, 'The video was not saved')
})

test('saves a shared video before its details are read', async () => {
  await restart('?unhurried')
  const before = saved().length
  openLink(LINK)
  await touch('Save now', 20)
  await until(() => saved().length === before + 1, 'the saved video', 90)
  picture('save-now')
  await until(() => !isWorking(), 'the end of the work', 30)
})

test('keeps every button in its place when the details of a video come', async () => {
  await restart('?unhurried')
  openLink(LINK)
  await waitStill('Save now', 20)
  /** Where Close, the large button and the folder are. */
  const places = () => {
    const screen = look()
    return ['Close', /^(Save now|Download)$/, /^Goes to /].map((name) => {
      const is = (words) => (name instanceof RegExp ? name.test(words) : name === words)
      const { left, top, bottom } = screen.find(({ words }) => words.some(is)).box
      return { left, middle: (top + bottom) >> 1 }
    })
  }
  const before = places()
  picture('reading')
  await waitStill('Audio only', 60)
  const [close, download, folder] = places()
  const isSame = (one, other) => Math.abs(one.middle - other.middle) <= 2
  check(isSame(before[0], close) && before[0].left === close.left, 'Close has moved')
  check(isSame(before[1], download), 'The large button has moved')
  check(isSame(before[2], folder), 'The folder has moved')
})

test('fills in a video link that was copied, once, and saves nothing by itself', async () => {
  const before = saved().length
  await restart('?copied', /^This is the link that you copied/)
  await waitFor('Audio only', 60)
  picture('copied-link')
  await openDownloads()
  check(!find('Next'), 'A copied link is in the queue')
  check(saved().length === before, 'A copied link was downloaded')
  check(!isWorking(), 'Something is being saved')

  // The same copy is not offered again.
  await restart()
  await sleep(4000)
  check(!find(/^This is the link that you copied/), 'The copied link was offered twice')
})

test('lists several pasted links and leaves out the wrong one', async () => {
  await restart('?clipboard')
  await touch('Paste')
  await waitFor('2 videos for the queue')
  await waitFor('https://example.com/video')
  picture('several-links')
  await touch('Add 2 videos to queue')
})

test('saves the queue one after the other, also when one video fails', async () => {
  const before = saved().length
  await touchBelow('Start all')
  // The clip has another number than the first link. YouTube answers so when a video is for sale.
  await waitFor('Failed: This video has to be paid for', 90)
  await until(() => saved().length === before + 1, 'the second video', 90)
  picture('queue-after')
  check(saved().length === before + 1, 'The second video was not saved')
  check(!isWorking(), 'The service is still there after the queue')
})

test('adds a video to the queue, changes the order and removes one', async () => {
  await restart()
  await emptyQueue()
  for (const quality of ['Audio only', /^Plays anywhere, /]) {
    await showClip()
    await touch(quality)
    await addToQueue()
    await waitFor(/^Added to the queue: /)
  }
  await waitFor(/^Paused, Audio only.*next$/)
  // This message goes away by itself after some seconds, and then everything below it moves up.
  await until(() => find('Next') && !find(/^Added to the queue: /), 'the end of the message', 20)
  await touchInMenu('Local: clip', /^Move down: /)
  // The menu stays open, for more than one step.
  await touch('Close')
  await waitFor(/^Paused, Plays anywhere.*next$/)
  await emptyQueue()
})

/** Writes into Android's own clock, which opens when the field with this name is pressed. */
async function setClock(name, time) {
  await touch(new RegExp(`^${name}: `))
  await touch(/^Switch to text input/)
  for (const [index, part] of time.split(':').entries()) {
    const fields = look().filter(({ type }) => type === 'android.widget.EditText')
    press(fields[index].box)
    shell('input keyevent KEYCODE_MOVE_END KEYCODE_DEL KEYCODE_DEL')
    shell(`input text ${part}`)
  }
  picture('clock')
  await touch(/^ok$/i)
}

test('starts the queue at a chosen time, although Android has ended the app', async () => {
  // Before Android 12, every app may set an alarm.
  if (api >= 31) shell(`appops set ${APP} SCHEDULE_EXACT_ALARM allow`)
  shell('settings put system time_12_24 24')
  await restart()
  const before = saved().length
  await showClip()
  await addToQueue()
  await touchInMenu('All waiting videos', 'Start later')
  // Closed without a choice, nothing changes.
  await touch('Start at: 02:00')
  picture('clock-opened')
  await touch(/^cancel$/i)
  await waitFor('Start at: 02:00')
  // Writing the time takes a while, and Android needs a moment to end the app before it comes.
  const [hour, minute, second] = shell('date +%H:%M:%S').trim().split(':').map(Number)
  const now = hour * 60 + minute + second / 60
  const at = Math.ceil(now + 2)
  const time = [Math.floor(at / 60) % 24, at % 60].map((part) => String(part).padStart(2, '0'))
  await setClock('Start at', time.join(':'))
  await waitFor(`Start at: ${time.join(':')}`)
  picture('start-later')
  await touch('Set time')
  await waitFor(new RegExp(`^The queue starts .* at ${time.join(':')}`))
  picture('start-planned')
  shell('input keyevent KEYCODE_HOME')
  await sleep(3000)
  shell(`am kill ${APP}`)
  const isThere = () => shell(`pidof ${APP} || true`).trim() !== ''
  await until(() => !isThere(), 'the end of the app', 15)
  await until(() => saved().length === before + 1, 'the video', (at - now) * 60 + 90)
  await until(() => !isWorking(), 'the end of the work', 30)
  check(!/ERROR/.test(shell(`dumpsys activity services ${APP}`)), 'The service has an error')
  shell('settings delete system time_12_24')
})

test('still knows the chosen time after the phone was restarted', async () => {
  await restart()
  await showClip()
  await addToQueue()
  await touchInMenu('All waiting videos', 'Start later')
  await touch('Set time')
  await waitFor(/^The queue starts /)
  await until(() => alarms() > 0, 'the alarm', 15)
  // Like a restart, this makes Android forget the alarms of the app.
  shell(`am force-stop ${APP}`)
  await until(() => alarms() === 0, 'the end of the alarm', 15)
  // Only Android itself may say this. The other number reaches an app that was stopped.
  shell(`su 0 am broadcast -a android.intent.action.BOOT_COMPLETED -p ${APP} -f 32`)
  await until(() => alarms() > 0, 'the alarm after the restart', 30)
  await restart()
  await openDownloads()
  await touch('Do not start by itself')
  await until(() => alarms() === 0, 'the end of the alarm', 15)
  await emptyQueue()
})

test('warns before an untested site, and refuses a video that does not fit', async () => {
  share('https://example.com/video')
  await waitFor('Grabmux has not been tested with example.com', 20)
  await waitFor('Try it')
  picture('untested-site')
  await restart('?huge')
  await showClip()
  await pressDownload()
  await waitFor(/^This download needs about .* of free space, but only .* is free/, 30)
  picture('too-big')
})

test('says that the phone is full, and goes on when there is room', async () => {
  // The test before had a video that is too big for any phone.
  await restart()
  const filler = '/data/local/tmp/grabmux-filler'
  const before = saved().length
  await showClip()
  // Most of the room goes first and at once, because the slow clip also comes to its end.
  const free = Number(/\s(\d+)\s+\d+%/.exec(shell('df -k /data'))?.[1])
  shell(`fallocate -l ${(free - 1_000_000) * 1024} ${filler}0`)
  await control('slow=300')
  await pressDownload()
  await waitFor(/^\d+%$/, 60)
  // Leaves nothing. The error at the end of each file is expected.
  const fill = (name, bytes) =>
    shell(`dd if=/dev/zero of=${filler}${name} bs=${bytes} 2>/dev/null; true`)
  let files = 0
  try {
    // Looking at the screen would write a file and delete it again, which makes a little room. This
    // clip is so small that it would fit there, so the test does not look until the app has stopped.
    shell('rm -f /sdcard/window.xml')
    fill(++files, 1048576)
    const end = Date.now() + 200_000
    while (isWorking() && Date.now() < end) {
      // Android itself makes room when there is none, by emptying the caches of apps.
      fill(++files, 512)
      await sleep(2000)
    }
    check(!isWorking(), 'The download goes on although the phone is full')
    picture('phone-is-full')
  } finally {
    for (let i = 0; i <= files; i++) shell(`rm -f ${filler}${i}`)
  }
  await waitFor('The phone is full', 20)
  await control('')
  await touch('Continue download')
  await waitFor('Saved and checked', 120)
  check(saved().length === before + 1, 'The video was not saved')
})

test('downloads also when the person refuses notifications, and says so in Settings', async () => {
  if (api < 33) return 'This Android has no such question'
  shell(`pm clear ${APP}`)
  await restart()
  await touch('I understand')
  const before = saved().length
  await showClip()
  await pressDownload()
  await touch(/^Don.t allow$/, 20)
  await waitFor('Saved and checked', 90)
  check(saved().length === before + 1, 'The video was not saved')
  await openSettings()
  await touchBelow("Open Android's settings")
  await sleep(1500)
  shell('input keyevent KEYCODE_BACK')
})

test('installs a new version over this one and keeps the history', async () => {
  const version = () => /versionName=(\S+)/.exec(shell(`dumpsys package ${APP}`))?.[1]
  shell(`appops set ${APP} REQUEST_INSTALL_PACKAGES allow`)
  await restart('?next')
  await touchBelow('Download new version')
  await touch('Install', 60)
  // The first time the person changes their mind.
  await touch(/^cancel$/i, 30)
  await waitFor(/^The new version was not installed/, 20)
  picture('update-declined')
  check(version() !== '99.0.0', 'It was installed after a no')
  await touch('Install', 20)
  await sleep(1500)
  picture('update-question')
  await touch(/^(update|install)$/i, 30)
  await until(() => version() === '99.0.0', 'the new version', 60)
  // Android still ends the old one for a moment, and on a slow computer also the new one.
  await sleep(6000)
  const isInFront = () =>
    /ResumedActivity[:=].*app\.grabmux/.test(shell('dumpsys activity activities'))
  await until(async () => {
    if (!isInFront()) open()
    if (find(/^Watch: Local: clip/)) return true
    scroll()
  }, 'the saved video in the list')
})

await runTests('functions')
