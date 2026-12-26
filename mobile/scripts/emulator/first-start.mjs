// Brings a fresh emulator to where the tests of the app leave it: the notice is read, notifications are
// allowed and one video is saved. For the parts that run on an emulator of their own, see run-all.sh.
import {
  APP,
  api,
  check,
  pressDownload,
  restart,
  runTests,
  saved,
  shell,
  showClip,
  test,
  touch,
  waitFor,
} from './phone.mjs'

test('is ready for the next tests, with one saved video', async () => {
  shell(`pm clear ${APP}`)
  shell('rm -rf /sdcard/Download/Grabmux')
  if (api >= 33) shell(`pm grant ${APP} android.permission.POST_NOTIFICATIONS`)
  await restart()
  await touch('I understand')
  await showClip()
  await pressDownload()
  await waitFor('Saved and checked', 90)
  check(saved().length === 1, `In the folder: ${saved().join(', ')}`)
})

await runTests('first-start')
