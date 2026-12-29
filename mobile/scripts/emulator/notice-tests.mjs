// The notifications of downloads: what they show, and what their buttons do (GM-476). The words and the pictures
// are made in tests/unit/downloads/notices.test.ts. Here is what only a real Android shows.
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  APP,
  addToQueue,
  api,
  check,
  control,
  freezePrograms,
  isWorking,
  openDownloads,
  picture,
  pressDownload,
  results,
  runTests,
  saved,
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

const CLIP = /Local: clip/
const SAVED = /Saved and checked/

test('shows the picture, the percentage and a line while a video is saved', async () => {
  await startOver()
  await showClip()
  await control('slow=1')
  await pressDownload()
  let notice
  const isShown = () => /android\.text=String \(\d+%/.test((notice = noticeOf(CLIP)) ?? '')
  await until(isShown, 'the percentage in the notification', 60)
  writeFileSync(join(results, 'notice-running.txt'), notice)
  check(/android\.largeIcon=Icon/.test(notice), 'It has no picture')
  check(/ vis=PRIVATE\b/.test(notice), 'It says too much on the lock screen')
  const line = api >= 36 ? /Notification\$ProgressStyle\)/ : /android\.progressMax=Integer \(100\)/
  check(line.test(notice), 'It has no line')
  check(buttonsOf(notice).join() === 'Cancel', `Its buttons: ${buttonsOf(notice)}`)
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
})

test('opens what was saved with the button of the notification', async () => {
  shell('input keyevent KEYCODE_HOME')
  await control('')
  let notice
  await until(() => (notice = noticeOf(SAVED)), 'the news that it was saved', 120)
  writeFileSync(join(results, 'notice-saved.txt'), notice)
  check(buttonsOf(notice).join() === 'Watch,Share', `Its buttons: ${buttonsOf(notice)}`)
  check(/android\.largeIcon=Icon/.test(notice), 'It has no picture')
  const names = "--es app.grabmux.SHORTCUT 'watch 1' --es app.grabmux.NOTICE 'video localvid_01'"
  const activity = `${APP}/app.grabmux.engine.ShortcutActivity`
  await pressOrSend(SAVED, /^watch$/i, `am start -n ${activity} ${names}`)
  await until(isPlaying, 'the video plays', 30)
  picture('notice-watched')
  check(!noticeOf(SAVED), 'The notification is still there')
  shell('input keyevent KEYCODE_BACK')
})

test('pauses the queue with the button of the notification, and goes on later', async () => {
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

await runTests('notices')
