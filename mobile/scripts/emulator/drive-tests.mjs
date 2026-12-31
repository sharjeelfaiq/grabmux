// Google Drive: an app with its name takes the files, and they come back from a folder. What Grabmux says and counts is in
// tests/unit/settings/whole-backup.test.tsx. Here is what only a real Android shows.
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
import {
  adb,
  APP,
  check,
  find,
  goHome,
  openSettings,
  picture,
  pressDownload,
  restart,
  runTests,
  saved,
  shell,
  showClip,
  sleep,
  startOver,
  test,
  touch,
  touchBelow,
  touchInMenu,
  until,
  waitFor,
} from './phone.mjs'
import { dragOver } from './fingers.mjs'
import { placeOf } from './swiping.mjs'

// These tests delete saved videos, which could be real on a phone.
if (!adb('get-serialno').startsWith('emulator-')) throw new Error('Only for an emulator')

const DRIVE = 'com.google.android.apps.docs'
const DOWNLOAD = '/sdcard/Download'
const LINE = /^Back up and restore/
const TITLE = 'Local: clip'
/** Some emulators have the real one, and Android puts no other app in its place. */
const hasReal = shell(`pm list packages ${DRIVE}`).split(/\r?\n/).includes(`package:${DRIVE}`)
const REAL = 'This phone has the real Google Drive.'

/** What the other app has read since this was asked last, as its size and its name. */
const readSoFar = new Set()
function taken() {
  const lines = adb('logcat', '-d', '-s', 'STAND-IN:I').match(/STAND-IN\s*: .*$/gm) ?? []
  const all = [...new Set(lines)].map((line) => line.replace(/^.*?: /, '').trim())
  const fresh = all.filter((line) => !readSoFar.has(line))
  fresh.forEach((line) => readSoFar.add(line))
  return fresh
}
/** The video that these tests save, as a file. */
let name = ''
const sizeNow = () => shell(`stat -c %s '${DOWNLOAD}/Grabmux/${name}'`).trim()
const openLine = async () => {
  await openSettings()
  await touchBelow(LINE)
}

test('shows no button without Google Drive', async () => {
  if (hasReal) return REAL
  await startOver()
  const before = saved()
  await showClip()
  await pressDownload()
  await waitFor('Saved and checked', 90)
  name = saved().find((one) => !before.includes(one))
  check(find('Share') && !find('Google Drive'), 'There is a button for Google Drive')
  execFileSync('bash', [join(import.meta.dirname, 'stand-in.sh'), DRIVE, 'takes-files'], {
    stdio: 'inherit',
  })
  // The app was installed while Grabmux was open.
  shell('input keyevent KEYCODE_HOME')
  await sleep(1000)
  shell(`am start -n ${APP}/.MainActivity`)
  await waitFor('Google Drive', 20)
})

test('hands a video to Google Drive, which can read all of it', async () => {
  if (hasReal) return REAL
  await goHome()
  await touchInMenu(TITLE, `Send: ${TITLE}`)
  await touch(`Google Drive: ${TITLE}`)
  await waitFor('Save 1 here', 30)
  picture('drive-one')
  const got = taken()
  check(got.join() === `${sizeNow()} ${name}`, got.join())
  await touch('Save 1 here')
  await waitFor(`More: ${TITLE}`)
})

test('hands over a backup with its list, and asks also after Android has ended Grabmux', async () => {
  if (hasReal) return REAL
  await openLine()
  await touch('Back up')
  await waitFor(/^1 file, .+, and your list\.$/)
  picture('back-up')
  await touch('Open Google Drive')
  await waitFor('Save 2 here', 30)
  const got = taken()
  check(
    got.some((line) => /^[1-9]\d* Grabmux backup .+\.json$/.test(line)),
    got.join(),
  )
  // Only an app behind another one can be ended like this.
  shell(`am kill ${APP}`)
  await touch('Save 2 here')
  await restart()
  await openSettings()
  await waitFor('Did Google Drive save them?')
  await waitFor('Before Grabmux closed, it handed 1 file and your list to Google Drive.')
  picture('back-up-asked')
  await touch('Yes, I pressed Save')
  await touchBelow(LINE)
  await touch('Back up')
  await waitFor(/^Nothing is new since your last backup today\.$/)
  await touch('Cancel')
})

const VIDEO = /^Local.*\.mp4/
const LIST = /^Grabmux backup .*json/

/** Opens Android's own picker where the files are. */
async function openPicker(button) {
  await touch(button)
  await sleep(2500)
  // It opens on the recent files, where Android leaves out the list.
  if (!find(LIST)) {
    await touch(/^show roots$/i)
    await touch(/^downloads$/i)
  }
  await waitFor(LIST)
  await waitFor(VIDEO)
  picture('restore-picker')
}

test('brings the video back from files that were chosen one after the other', async () => {
  if (hasReal) return REAL
  const size = sizeNow()
  await goHome()
  await touchInMenu(TITLE, `Delete file: ${TITLE}`)
  await touch('Delete the file')
  await until(() => !saved().includes(name), 'the file to disappear', 20)
  // As on a new phone.
  await startOver()
  shell(`cd /sdcard/Android/data/${DRIVE}/files && mv *.json *.mp4 ${DOWNLOAD}/`)
  await openLine()
  await touch('Restore from a backup')
  await waitFor(/^Android opens its own window for choosing files/)
  await openPicker('Choose files')
  await touch(VIDEO)
  await waitFor(/^The list is missing/, 30)
  await openPicker('Choose more files')
  await touch(LIST)
  await waitFor(/^1 will be copied to this phone, /, 30)
  picture('restore-question')
  await touch('Restore')
  await waitFor('1 video was restored.', 60)
  picture('restored')
  check(saved().includes(name), saved().join())
  check(sizeNow() === size, 'The file has another size')

  // Several at once, which Android hands over in another way, and nothing comes a second time.
  await touch('Restore from a backup')
  await openPicker('Choose files')
  dragOver(placeOf(VIDEO), placeOf(VIDEO))
  await touch(LIST)
  picture('restore-picker-several')
  await touch(/^(select|open)$/i)
  await waitFor('All of these videos are on this phone already.', 30)
  await touch('Close')
  await goHome()
  await waitFor(`Watch: ${TITLE}`)
  shell(`cd ${DOWNLOAD} && rm -f 'Grabmux backup'*.json Local*.mp4`)
})

test('opens the real Google Drive where it is, and stays as it was', async () => {
  if (!hasReal) return 'This phone has the stand-in.'
  await startOver()
  await showClip()
  await pressDownload()
  await waitFor('Saved and checked', 90)
  await touch('Google Drive')
  // Without an account it asks for one. Its words are not those of Grabmux, so only the app itself is looked at.
  await until(() => shell('dumpsys activity activities').includes(DRIVE), 'Google Drive', 30)
  await sleep(3000)
  picture('real-drive')
  check(shell(`pidof ${APP} || true`).trim(), 'Grabmux has ended')
  await restart()
})

await runTests('Google Drive')
if (!hasReal) adb('uninstall', DRIVE)
