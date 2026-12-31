// Names that the user gives to videos, in Downloads and in a folder of their own (GM-334).
import {
  allowNotifications,
  check,
  closeOptions,
  find,
  goHome,
  look,
  openOption,
  openSettings,
  picture,
  pressDownload,
  restart,
  runTests,
  saved,
  saveToFolder,
  shell,
  showClip,
  sleep,
  test,
  touch,
  touchButton,
  touchField,
  touchInMenu,
  until,
  waitFor,
} from './phone.mjs'
import { pressEnter } from './typing.mjs'

allowNotifications()
const FOLDER = '/sdcard/Download/Kites'
const inFolder = () => shell(`ls ${FOLDER} 2>/dev/null || true`).split(/\r?\n/).filter(Boolean)
/** At the end of what stands in the field already. */
async function addToName(words) {
  // When the cursor is there already, Android may take this key as the way to the last button, and the space
  // would press it.
  await until(async () => {
    await touchField('Name')
    shell('input keyevent KEYCODE_MOVE_END')
    return look().some(({ type, hasFocus }) => hasFocus && type === 'android.widget.EditText')
  }, 'the cursor in the name')
  shell(`input text '${words.replaceAll(' ', '%s')}'`)
  await sleep(500)
}
const SAVE = /^Change name$/
async function rename(title, words, save) {
  await goHome()
  await touchInMenu(title, `Change name: ${title}`)
  await addToName(words)
  picture('change-name')
  await save()
  await until(() => !find(SAVE), 'the end of the question', 20)
  await waitFor(`More: ${title}${words}`, 20)
}

test('saves a video under the name that was typed', async () => {
  await restart()
  const before = saved()
  await showClip()
  await openOption(/^Name: /)
  await addToName(' one')
  await waitFor(/^Name of the file: Local clip one \[localvid_01\]/)
  picture('name')
  await closeOptions()
  await pressDownload()
  await waitFor('Saved and checked', 90)
  const files = saved().filter((name) => !before.includes(name))
  check(/^Local clip one \[localvid_01\].*\.\w+$/.test(files.join()), `Saved: ${files.join()}`)
})

test('gives a saved video another name', async () => {
  // The button is above the keyboard, and the first touch counts.
  await rename('Local: clip one', ' two', () => touchButton(SAVE))
  const files = saved().filter((name) => name.startsWith('Local clip one'))
  check(/^Local clip one two \[localvid_01\][^,]*\.\w+$/.test(files.join()), files.join())
})

test('gives a video in a folder of the user another name, and does not take one that is there', async () => {
  shell(`rm -rf ${FOLDER}; mkdir -p ${FOLDER}`)
  await saveToFolder('Kites')
  await showClip()
  await pressDownload()
  await waitFor('Saved and checked', 90)
  await until(() => inFolder().length === 1, 'the file in the folder', 20)
  const [file] = inFolder()
  const ending = /\.\w+$/.exec(file)[0]
  shell(`echo mine > '${FOLDER}/Local clip three [localvid_01]${ending}'`)
  await rename('Local: clip', ' three', () => pressEnter(() => !find(SAVE)))
  const files = inFolder().sort()
  check(files.length === 2, `There is: ${files.join(', ')}`)
  check(
    files.every((name) => /^Local clip three \[localvid_01\]/.test(name)),
    files.join(', '),
  )
  const mine = shell(`cat '${FOLDER}/Local clip three [localvid_01]${ending}'`).trim()
  check(mine === 'mine', 'The file of somebody else was replaced')
  // The new address still leads to the video.
  await goHome()
  await touchInMenu('Local: clip three', 'Delete file: Local: clip three')
  await touch('Delete the file')
  await until(() => inFolder().length === 1, 'the deletion', 20)
})

// The same in Downloads is in tests/device/saved-files.ts.
test('saves and renames in a folder of the user also when 32 files have the name', async () => {
  // It is the folder of the test before this one, and Grabmux still saves there.
  shell(`rm -rf ${FOLDER}; mkdir -p ${FOLDER}`)
  // The kind of file is the one that an earlier test has chosen.
  const fill = (name) => {
    const number = 'i=1; while [ $i -lt 32 ]; do echo mine > "$n ($i).$e"; i=$((i+1)); done'
    const both = `for e in mp4 mkv; do echo mine > "$n.$e"; ${number}; done`
    shell(`cd ${FOLDER}; n='${name} [localvid_01]'; ${both}`)
  }
  const isThere = (name) => () => inFolder().some((file) => file.startsWith(`${name}.`))
  fill('Local clip')
  check(inFolder().length === 64, `There is: ${inFolder().join(', ')}`)
  await showClip()
  await pressDownload()
  await waitFor('Saved and checked', 90)
  await until(isThere('Local clip [localvid_01] (32)'), 'the 33rd file', 20)
  fill('Local clip four')
  await rename('Local: clip', ' four', () => touchButton(SAVE))
  await until(isThere('Local clip four [localvid_01] (32)'), 'its new name', 20)
  check(inFolder().length === 129, `There is: ${inFolder().join(', ')}`)
  // The next tests save in Downloads.
  await openSettings(/^Save to/)
  await touch('Use Downloads')
  await waitFor('Downloads/Grabmux', 10)
  shell(`rm -rf ${FOLDER}`)
})

await runTests('names')
