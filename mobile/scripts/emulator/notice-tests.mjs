// The notifications of downloads: what they show, what their buttons do (GM-476) and the status bar (GM-477). The
// words and the pictures are made in tests/unit/downloads/notices.test.ts. Here is what only a real Android shows.
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  APP,
  addToQueue,
  api,
  check,
  control,
  find,
  freezePrograms,
  goHome,
  hasSigns,
  isWorking,
  notices,
  openDownloads,
  openSettings,
  picture,
  pressDownload,
  results,
  runTests,
  saved,
  scrollTo,
  shell,
  showClip,
  sleep,
  startOver,
  test,
  touchBelow,
  until,
  waitFor,
} from './phone.mjs'
import { isPlaying } from './playing.mjs'
import { buttonsOf, noticeOf, pressOrSend } from './shade.mjs'
import { isPart } from './swiping.mjs'

const CLIP = /Local: clip/
const SAVED = /Saved and checked/
/** Asked for by the app, and agreed to by Android. */
const ASKED = /android\.requestPromotedOngoing=Boolean \(true\)/
const SIGN = /android\.shortCriticalText=String \(\d+%\)/
const AGREED = /\bPROMOTED_ONGOING\b/

test('shows the picture, the percentage and a line while a video is saved', async () => {
  await startOver()
  await showClip()
  await control('slow=1')
  await pressDownload()
  let notice
  const isShown = () => /android\.text=String \(\d+%/.test((notice = noticeOf(CLIP)) ?? '')
  await until(isShown, 'the percentage in the notification', 60)
  // The picture is fetched beside the download, so a slow phone can show the first percentage before it.
  const hasPicture = () => /android\.largeIcon=Icon/.test((notice = noticeOf(CLIP)) ?? '')
  await until(hasPicture, 'the picture in the notification', 30)
  writeFileSync(join(results, 'notice-running.txt'), notice)
  check(/ vis=PRIVATE\b/.test(notice), 'It says too much on the lock screen')
  const line = api >= 36 ? /Notification\$ProgressStyle\)/ : /android\.progressMax=Integer \(100\)/
  check(line.test(notice), 'It has no line')
  check(buttonsOf(notice).join() === 'Cancel', `Its buttons: ${buttonsOf(notice)}`)
  check(ASKED.test(notice) === api >= 36, 'The status bar')
  check(SIGN.test(notice) === api >= 36, 'The percentage for the status bar')
  if (hasSigns) check(AGREED.test(notice), 'Android has not agreed to the status bar')
  shell('cmd statusbar expand-notifications')
  await sleep(2000)
  picture('notice-running')
  if (api >= 30) {
    shell('cmd uimode night yes')
    await sleep(3000)
    picture('notice-running-dark')
    shell('cmd uimode night no')
  }
  shell('cmd statusbar collapse')
  if (hasSigns) {
    // Only a person can judge how Android draws it. Above the app itself it is not there.
    shell('input keyevent KEYCODE_HOME')
    await sleep(3000)
    picture('notice-sign')
    shell('input keyevent KEYCODE_SLEEP')
    await sleep(1500)
    shell('input keyevent KEYCODE_WAKEUP')
    await sleep(3000)
    picture('notice-locked')
    shell('wm dismiss-keyguard')
    await sleep(1500)
  }
})

test('opens what was saved with the button of the notification', async () => {
  shell('input keyevent KEYCODE_HOME')
  await control('')
  let notice
  await until(() => (notice = noticeOf(SAVED)), 'the news that it was saved', 120)
  writeFileSync(join(results, 'notice-saved.txt'), notice)
  check(buttonsOf(notice).join() === 'Watch,Share', `Its buttons: ${buttonsOf(notice)}`)
  check(/android\.largeIcon=Icon/.test(notice), 'It has no picture')
  check(
    !notices()
      .split(/^(?= +NotificationRecord\()/m)
      .some((one) => AGREED.test(one)),
    'The sign stays',
  )
  const names = "--es app.grabmux.SHORTCUT 'watch 1' --es app.grabmux.NOTICE 'video localvid_01'"
  const activity = `${APP}/app.grabmux.engine.ShortcutActivity`
  await pressOrSend(SAVED, /^watch$/i, `am start -n ${activity} ${names}`)
  await until(isPlaying, 'the video plays', 30)
  picture('notice-watched')
  check(!noticeOf(SAVED), 'The notification is still there')
  shell('input keyevent KEYCODE_BACK')
})

test('pauses the queue with the button of the notification, and goes on later', async () => {
  // Without the news of an earlier video, which has the same title.
  await startOver()
  const before = saved().length
  await showClip()
  await addToQueue()
  await openDownloads()
  // It stands still, because Android describes the screen only when nothing moves on it.
  await control('stalls=1')
  await touchBelow('Start all')
  await until(() => buttonsOf(noticeOf(CLIP) ?? '').includes('Pause'), 'the button Pause', 60)
  await until(() => /android\.text=String \(\d+%/.test(noticeOf(CLIP) ?? ''), 'the percentage', 60)
  freezePrograms()
  check(!ASKED.test(noticeOf(CLIP)), 'A queue is in the status bar')
  // The notification itself opens Downloading, wherever the app was left.
  await goHome()
  shell('input keyevent KEYCODE_HOME')
  await sleep(1500)
  await pressOrSend(CLIP, CLIP, `am start -n ${APP}/.MainActivity --es app.grabmux.PAGE download`)
  await isPart('Downloading')
  picture('notice-pressed')
  const service = `${APP}/app.grabmux.engine.WorkService`
  await pressOrSend(CLIP, /^pause$/i, `am startservice -n ${service} -a app.grabmux.PAUSE`)
  await until(() => !isWorking(), 'the pause', 30)
  check(saved().length === before, 'It was saved')
  check(!noticeOf(CLIP), 'The notification is still there')
  await control('')
  await openDownloads()
  await waitFor(/^Paused\b/)
  picture('notice-paused')
  await touchBelow('Start all')
  await until(() => saved().length === before + 1, 'the saved video', 120)
  await until(() => !isWorking(), 'the end of the work', 30)
})

test('has a switch for the status bar, where Android knows such a sign', async () => {
  const name = 'Progress in the status bar'
  await openSettings()
  // It stands between these two.
  await scrollTo('Sounds')
  check(Boolean(find(name)) === hasSigns, `The switch: ${Boolean(find(name))}`)
  picture('notice-switch')
  if (!hasSigns) return
  await touchBelow(name)
  await showClip()
  await control('slow=1')
  await pressDownload()
  const isShown = () => /android\.text=String \(\d+%/.test(noticeOf(CLIP) ?? '')
  await until(isShown, 'the percentage in the notification', 60)
  check(!ASKED.test(noticeOf(CLIP)), 'It is in the status bar although that is switched off')
  await control('')
  await until(() => !isWorking(), 'the end of the work', 120)
  await openSettings()
  await touchBelow(name)
})

await runTests('notices')
