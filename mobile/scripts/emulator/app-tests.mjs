// The app as a whole: its start, the background, its pages and Android's own buttons.
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  APP,
  LINK,
  MAIN_PAGE,
  api,
  check,
  clearLog,
  control,
  find,
  freezePrograms,
  goHome,
  heard,
  hasTransferJob,
  isWorking,
  look,
  notices,
  open,
  openDownloads,
  openLink,
  openSettings,
  picture,
  pressDownload,
  restart,
  results,
  runTests,
  saved,
  screenPoints,
  scroll,
  scrollTo,
  shell,
  showClip,
  size,
  sleep,
  soundsPlayed,
  test,
  touch,
  touchBelow,
  until,
  waitFor,
} from './phone.mjs'
import { noticeOf, pressOrSend } from './shade.mjs'

test('opens on its first page and shows the notice about permission', async () => {
  shell(`pm clear ${APP}`)
  shell('rm -rf /sdcard/Download/Grabmux')
  await control('')
  shell(`am start -W -n ${APP}/.MainActivity -a android.intent.action.VIEW -d grabmux://device-app`)
  await waitFor('Save a video to this phone', 60)
  picture('start')
  await touch('I understand')
  check(!find('I understand'), 'The notice is still there')
})

test('opens a link from another program', async () => {
  openLink(`${LINK}?si=abc`)
  await waitFor('Audio only', 60)
  await waitFor('Local: clip')
  picture('video')
})

test('asks for notifications once, saves the video and opens it', async () => {
  const before = saved().length
  await pressDownload()
  if (api >= 33) await touch('Allow', 20)
  await waitFor('Saved and checked', 90)
  // The page says it, so there is only the sound.
  await heard(1)
  picture('saved')
  check(saved().length === before + 1, `In the folder: ${saved().join(', ')}`)
  // Android's own players and galleries take the title and the artist from here.
  const list = 'content query --uri content://media/external/video/media --projection title:artist'
  const isKnown = () => /title=Local: clip, artist=Grabmux tests/.test(shell(list))
  await until(isKnown, 'Android knows the title and the channel', 20)
})

test('goes on behind other apps with the screen off, and tells when it ends', async () => {
  const before = saved().length
  await showClip()
  await control('slow=1')
  await pressDownload()
  await waitFor(/^\d+%$/, 30)
  picture('downloading')
  check(isWorking(), 'There is no foreground service')
  shell('input keyevent KEYCODE_HOME')
  shell('input keyevent KEYCODE_SLEEP')
  await sleep(4000)
  check(isWorking(), 'The service has ended behind other apps')
  // Without it, a long download would end after six hours.
  if (api >= 34) check(hasTransferJob(), 'Android has not taken it over as a transfer')
  check(/Local: clip/.test(notices()), 'There is no notification with the progress')
  const end = Date.now() + 120_000
  while (saved().length === before && Date.now() < end) await sleep(1000)
  check(saved().length === before + 1, 'It did not end behind other apps')
  await sleep(1500)
  // First, because a dark screen would let every test after this one fail too.
  shell('input keyevent KEYCODE_WAKEUP')
  shell('wm dismiss-keyguard')
  await control('')
  check(!isWorking(), 'The service is still there after the end')
  const shown = noticeOf(/Saved and checked/)
  check(shown, 'There is no notification about the end')
  const [, channel] = /\bchannel=([\w-]+)\.\d+/.exec(shown) ?? []
  check(channel === 'saved', `The notification has the category ${channel}`)
  check(
    shown.includes(`${APP}/raw/grabmux_two_lines_saved`),
    'It does not have the sound of Grabmux',
  )
  // The notification plays it, and the app stays silent.
  check(soundsPlayed() <= 1, 'The sound was played twice')
  writeFileSync(join(results, 'notifications.txt'), notices())
})

const isOpen = () =>
  waitFor(MAIN_PAGE, 15).then(
    () => true,
    () => false,
  )

/**
 * Takes the app out of the list of recent ones, as a finger does. A card springs back when the way is
 * shorter than half of the screen, and a slow virtual phone sees no speed in it. So the way is long, and
 * Android is asked whether the app is really gone.
 */
async function swipeAway() {
  const listed = () =>
    shell('dumpsys activity recents').match(
      new RegExp(`Recent #\\d+: Task\\S* #(\\d+) .*[=:]${APP}\\b`),
    )?.[1]
  shell('input keyevent KEYCODE_APP_SWITCH')
  await sleep(2500)
  picture('recent-apps')
  const { width, height } = size()
  const [from, to] = [0.64, 0.02].map((share) => Math.round(height * share))
  for (let i = 0; i < 2 && listed(); i++) {
    shell(`input swipe ${width >> 1} ${from} ${width >> 1} ${to} 400`)
    for (const end = Date.now() + 5000; listed() && Date.now() < end;) await sleep(500)
  }
  // On the virtual phones with Android 15 and 16 the launcher notices the swipe, but leaves the card where it
  // is. When it takes one, it asks Android to remove the task. So this asks for the same, and Grabmux is
  // closed in the same way.
  const task = listed()
  if (task) {
    console.log('The launcher did not take the swipe, so Android is asked to remove the app')
    shell('input keyevent KEYCODE_HOME')
    await sleep(1000)
    shell(`am stack remove ${task}`)
  }
  // The launcher of a busy one can be a minute late, and would then close what was opened again.
  await until(() => !listed(), 'the app leaves the list of recent ones', 60)
}

test('goes on after the app was swiped away, and shows the result when it is opened again', async () => {
  const before = saved().length
  open()
  await showClip()
  await control('slow=512')
  await pressDownload()
  await waitFor(/^\d+%$/, 30)
  const program = () => shell(`pidof ${APP} || true`).trim()
  const first = program()
  await swipeAway()
  await sleep(2000)
  check(isWorking(), 'The download ended when the app was swiped away')
  const end = Date.now() + 120_000
  while (saved().length === before && Date.now() < end) await sleep(1000)
  check(saved().length === before + 1, 'The video was not saved')
  await control('')
  open()
  // Android ends an app that was swiped away soon after its work, sometimes just as it is opened again.
  // Then a person opens it once more. If it ended for another reason, that is a fault.
  if (!(await isOpen())) {
    const [last] = shell(`dumpsys activity exit-info ${APP}`).split('ApplicationExitInfo #1')
    check(/remove task/i.test(last), `Grabmux is not open. How it ended:\n${last.slice(0, 900)}`)
    open()
    await waitFor(MAIN_PAGE, 30)
  }
  if (program() === first) {
    await openDownloads()
    await waitFor('Saved and checked', 30)
  } else {
    // It has begun anew, so the video is only in the list.
    const listed = () => look().filter(({ words }) => words.includes('Watch: Local: clip')).length
    await until(() => listed() === before + 1, 'the video in the list', 30)
  }
})

test('opens about as quickly with thousands of videos', async () => {
  // The first start fills the database, and all of them take the time to look at the screen.
  await restart('?many')
  const timed = async (wants) => {
    const start = Date.now()
    await restart(wants)
    return Date.now() - start
  }
  const [usual, many] = [await timed(''), await timed('?many')]
  console.log(`Opening took ${usual} ms, and ${many} ms with 3,000 waiting and 5,000 saved videos`)
  check(many - usual < 3000, 'Many videos make it slow')
  await openDownloads()
  await waitFor('Video 5001')
  picture('many-videos')
  await restart()
})

test('is stopped from its notification', async () => {
  open()
  await showClip()
  // It stands still, because Android describes the screen only when nothing moves on it.
  await control('stalls=1')
  await pressDownload()
  await waitFor(/^\d+%$/, 30)
  freezePrograms()
  const service = `${APP}/app.grabmux.engine.WorkService`
  await pressOrSend(
    /Local: clip/,
    /^cancel$/i,
    `am startservice -n ${service} -a app.grabmux.CANCEL`,
  )
  const end = Date.now() + 30_000
  while (isWorking() && Date.now() < end) await sleep(500)
  check(!isWorking(), 'The download goes on')
  await control('')
})

test('keeps a crash on the phone for a report', async () => {
  await restart()
  // An error in Android's own code in the app, as Android can make it for tests.
  shell(`am crash ${APP}`)
  await until(() => shell(`pidof ${APP} || true`).trim() === '', 'the end of the app', 15)
  await sleep(1000)
  // It was wanted, so it is no fault of this run.
  await clearLog()
  await restart()
  await openSettings('Downloads and errors')
  // Android 13 and later show what was copied. With the long time of run-all.sh that stays over the app for minutes and
  // takes so much of a virtual phone that each start of the app needs five seconds more.
  const wait = (ms) => shell(`settings put secure accessibility_interactive_ui_timeout_ms ${ms}`)
  wait(0)
  try {
    await touch('Copy report')
    await waitFor(/^The report was copied/)
    picture('crash-report')
    const isShown = () => shell('dumpsys window windows').includes('ClipboardOverlay')
    await until(() => !isShown(), 'Android no longer shows what was copied', 30)
  } finally {
    wait(600_000)
  }
  const kept = shell(`su 0 cat /data/data/${APP}/files/crashes.jsonl`)
  check(/"where":"system"/.test(kept) && /android\.app\./.test(kept), `It has only: ${kept}`)
})

test('starts quickly', async () => {
  const times = []
  for (let i = 0; i < 5; i++) {
    shell(`am force-stop ${APP}`)
    await sleep(1000)
    const answer = shell(`am start -W -n ${APP}/.MainActivity`)
    times.push(Number(/TotalTime: (\d+)/.exec(answer)?.[1]))
  }
  console.log(`     First picture after ${times.join(', ')} ms`)
  await waitFor(MAIN_PAGE, 20)
  const memory = /TOTAL PSS:\s+(\d+)|TOTAL\s+(\d+)/.exec(shell(`dumpsys meminfo ${APP}`))
  console.log(`     Memory: ${Math.round(Number(memory?.[1] ?? memory?.[2]) / 1024)} MB`)
})

// The older one does not let a test change the phone, so the choice in the app is used there.
const isOld = api < 30
const chooseTheme = async (name) => {
  await openSettings(/^Theme/)
  await touch(name)
}
// One test for each, so that a failure in one does not hide the results of the next.
const LOOKS = {
  light: {},
  dark: {
    begin: () => (isOld ? chooseTheme('Dark') : shell('cmd uimode night yes')),
    end: async () => {
      if (!isOld) return shell('cmd uimode night no')
      // From wherever the test has stopped.
      await restart()
      await chooseTheme('Same as the phone')
    },
  },
  large: {
    begin: () => shell('settings put system font_scale 1.3'),
    end: () => shell('settings put system font_scale 1.0'),
  },
  sideways: {
    begin: () => {
      shell('settings put system accelerometer_rotation 0')
      shell('settings put system user_rotation 1')
      if (isOld) shell('wm set-user-rotation lock 1')
    },
    end: () => {
      shell('settings put system user_rotation 0')
      if (isOld) shell('wm set-user-rotation lock 0')
    },
  },
}
for (const [name, { begin, end }] of Object.entries(LOOKS)) {
  test(`has every page: ${name}`, async () => {
    // The test before may have started the usual app, which would ask YouTube for the clip.
    await restart()
    try {
      await begin?.()
      await sleep(2500)
      await goHome()
      picture(`${name}-home`)
      await openSettings()
      picture(`${name}-settings`)
      for (const line of [
        'Quality',
        'Names and folders',
        'Proxy and connection',
        'Updates and versions',
      ]) {
        await touchBelow(new RegExp(`^${line}`))
        await waitFor('Close')
        picture(`${name}-${line.split(' ')[0].toLowerCase()}`)
        await touch('Close')
      }
      await showClip()
      picture(`${name}-video`)
      await goHome()
    } finally {
      await end?.()
      await sleep(2500)
    }
  })
}

/** How many points of the screen have this colour, written as "ffc629". */
function pointsIn(colour) {
  const wanted = Buffer.from(colour, 'hex')
  const { points } = screenPoints()
  let count = 0
  for (let at = 0; at < points.length; at += 4) {
    if (points.subarray(at, at + 3).equals(wanted)) count++
  }
  return count
}

test('takes the colours of the wallpaper, and a new one at once', async () => {
  const YELLOW = 'ffc629'
  const name = 'Colors of the wallpaper'
  // The button Paste alone has more.
  const isOnScreen = (colour) => pointsIn(colour) > 5000
  await restart()
  check(isOnScreen(YELLOW), 'The usual colour is missing')
  await openSettings(/^Theme/)
  if (api < 31) return check(!find(name), 'The choice is there before Android 12')
  // As Android's own page for the wallpaper notes it.
  const choose = (colour) => {
    const kind = 'android.theme.customization'
    const choice = {
      [`${kind}.system_palette`]: colour,
      [`${kind}.theme_style`]: 'TONAL_SPOT',
      [`${kind}.color_source`]: 'preset',
    }
    shell(`settings put secure theme_customization_overlay_packages '${JSON.stringify(choice)}'`)
  }
  const tone = () => {
    const answer = shell('su 0 cmd overlay lookup android android:color/system_accent1_200')
    return /#ff([0-9a-f]{6})/i.exec(answer)?.[1]?.toLowerCase()
  }
  const usual = tone()
  try {
    await touch(name)
    await goHome()
    await until(() => isOnScreen(usual), `the colour ${usual}`, 20)
    check(!isOnScreen(YELLOW), 'The usual colour is still there')
    // The virtual phone of Android 12 makes no colours itself. Its log then has "Applying overlays:" and nothing behind it.
    if (api === 31) return
    // The app stays in front.
    choose('1E8E3E')
    await until(() => tone() !== usual, 'the new colours of Android', 30)
    await until(() => isOnScreen(tone()), `the colour ${tone()}`, 20)
    picture('wallpaper-green')
  } finally {
    shell('settings delete secure theme_customization_overlay_packages')
    await sleep(3000)
    await openSettings(/^Theme/)
    await touch(name)
    await goHome()
  }
  await until(() => isOnScreen(YELLOW), 'the usual colour', 20)
})

test('shows About and a licence, and goes back with the Back button', async () => {
  await openSettings()
  await touchBelow('About and licences')
  await waitFor(/^Python 3/)
  picture('about')
  await touchBelow(/^Read the Python licence/)
  await waitFor('Copy all')
  picture('licence')
  // Settings comes back as it was left, with its last lines.
  for (const wanted of ['Included programs', 'Downloads and errors', MAIN_PAGE]) {
    shell('input keyevent KEYCODE_BACK')
    await waitFor(wanted, 10)
  }
})

test('lists what Grabmux can do, and hands its address to a friend', async () => {
  await restart()
  await openSettings()
  await touchBelow('Apps')
  await waitFor('Send link to my PC')
  picture('apps')
  shell('input keyevent KEYCODE_BACK')
  await waitFor('Apps')
  await touchBelow('What Grabmux can do')
  await touch(/^Paste a link\. /)
  await waitFor('How it works, in your browser')
  picture('what-it-can-do')
  shell('input keyevent KEYCODE_BACK')
  await touchBelow('Send Grabmux to a friend')
  const chooser = /ChooserActivity|ResolverActivity/
  await until(
    () => chooser.test(shell('dumpsys activity activities')),
    "Android's page for sharing",
    20,
  )
  await sleep(2000)
  picture('for-a-friend')
  shell('input keyevent KEYCODE_BACK')
  await waitFor('Send Grabmux to a friend')
})

/** Android's picker sometimes never fills its list. Then it is closed and opened again, as a person would. */
async function openPicker(wanted, triesLeft = 3) {
  await restart('?chosen', 'Nothing chosen')
  await touch('Choose a file')
  await sleep(2500)
  // The picker begins with the newest files or with the folder that was open last.
  if (find(wanted)) return
  await touch(/^show roots$/i)
  await touch(/^downloads$/i)
  try {
    await waitFor(wanted, 15)
  } catch (error) {
    if (triesLeft === 1) throw error
    for (const picker of ['com.google.android.documentsui', 'com.android.documentsui'])
      shell(`am force-stop ${picker}`)
    await openPicker(wanted, triesLeft - 1)
  }
}

test('deletes the file that was chosen in Android’s own picker, and no other', async () => {
  const files = ['kites-one.txt', 'kites-two.txt'].map((name) => `/sdcard/Download/${name}`)
  for (const file of files) shell(`echo kite > ${file}`)
  await openPicker(/^kites-one\.txt/)
  picture('file-picker')
  await touch(/^kites-one\.txt/)
  await waitFor(/^Chosen: kites-one\.txt\. Open the Files app/)
  const isThere = (file) => shell(`[ -e ${file} ] && echo yes || true`).trim() === 'yes'
  check(files.every(isThere), 'A file is gone before the press')
  await touch('Delete what was chosen')
  await waitFor('It is gone')
  check(!isThere(files[0]) && isThere(files[1]), 'Android deleted something else')
  shell(`rm ${files[1]}`)
  // From the page of this test, the Back button leaves the app.
  await restart()
})

test('opens Android’s own folder picker and keeps Downloads when nothing is chosen', async () => {
  await openSettings(/^Save to/)
  await touch('Change folder')
  await sleep(2500)
  picture('folder-picker')
  check(!find('Change folder'), 'The picker did not open')
  for (let i = 0; i < 6 && !find('Change folder'); i++) {
    shell('input keyevent KEYCODE_BACK')
    await sleep(1000)
  }
  await waitFor('Downloads/Grabmux', 10)
})

test('keeps the history after Android has ended the app', async () => {
  await restart()
  await until(async () => {
    if (find(/^Watch: Local: clip/)) return true
    scroll()
  }, 'the saved video in the list')
  picture('history-after-restart')
})

const isQuiet = () => shell('settings get global zen_mode').trim() === '1'
/** Do not disturb. Android 10 has no command for it, so there its own button is pressed. */
async function setQuiet(wanted) {
  if (isQuiet() === wanted) return
  if (api < 30) {
    shell('cmd statusbar expand-settings')
    await touch(/^do not disturb/i, 20)
    shell('cmd statusbar collapse')
  } else shell(`cmd notification set_dnd ${wanted ? 'priority' : 'all'}`)
  await until(() => isQuiet() === wanted, `Do not disturb is ${wanted ? 'on' : 'off'}`, 10)
}

/** The categories with a sound that Android has for the app now, without those that were replaced. */
const categories = () =>
  shell('dumpsys notification')
    .split(/\r?\n/)
    .flatMap((line) => {
      const [, id, meaning] =
        /NotificationChannel\{mId='((saved|needs-you)[.\d]*)'/.exec(line) ?? []
      const isGone = /mDeleted=true/.test(line)
      return id && !isGone ? [{ id, meaning, sound: /mSound=([^,]*),/.exec(line)?.[1] ?? '' }] : []
    })
const hasSounds = (name) =>
  until(
    () => {
      const found = new Map(categories().map(({ id, ...one }) => [id, one]))
      const ends = { saved: `${name}_saved`, 'needs-you': `${name}_needs_you` }
      return (
        found.size === 2 &&
        [...found.values()].every((one) => one.sound.endsWith(ends[one.meaning]))
      )
    },
    `Android has one category for each meaning, with the sound ${name}`,
    10,
  )

test('plays its sounds in Settings, never on Do not disturb, and leads to those of Android', async () => {
  await openSettings()
  await touchBelow('Notification sound')
  await waitFor('Play "Failed"')
  picture('sounds')
  const before = soundsPlayed()
  await touch('Play "Failed"')
  await heard(before + 1)
  try {
    await setQuiet(true)
    await touch('Play "Completed"')
    await waitFor('Do not disturb is on, so nothing is heard now.')
    check(soundsPlayed() === before + 1, 'A sound was played on Do not disturb')
  } finally {
    await setQuiet(false)
  }
  await hasSounds('two_lines')
  await touch('Grab-mux')
  await heard(before + 2)
  await hasSounds('grab_mux')
  // The first one that this phone has. Every Android has other names.
  await scrollTo('This phone')
  scroll()
  await sleep(600)
  const rows = look().filter(({ words }) => words.length > 0)
  const heading = rows.findIndex(({ words }) => words.includes('This phone'))
  const [first] = rows[heading < 0 ? Math.floor(rows.length / 2) : heading + 1].words
  picture('sounds-of-the-phone')
  await touch(first)
  // What is said about it stands on top. The button that closes the list has gone up there with its title.
  shell('input keyevent KEYCODE_BACK')
  await sleep(600)
  await touchBelow('Notification sound')
  await waitFor('This is one sound, so it is heard for both.')
  check(
    categories().every(({ sound }) => sound.startsWith('content://')),
    categories(),
  )
  await touch('Two lines, one note, default')
  await hasSounds('two_lines')
  await touch('Choose others in Android')
  const front = () => shell('dumpsys activity activities')
  const isThere = () => /ResumedActivity[:=].*com\.android\.settings/.test(front())
  await until(isThere, 'the settings of Android are there', 20)
  await waitFor(/^Grabmux/, 20)
  picture('sounds-in-android')
  shell('input keyevent KEYCODE_BACK')
  await waitFor('Play "Completed"', 20)
  await touch('Close')
})

await runTests('app')
