// Names that the user gives to videos, in Downloads and in a folder of their own (GM-334).
import {
  check,
  closeOptions,
  find,
  goHome,
  openOption,
  openSettings,
  picture,
  pressDownload,
  restart,
  runTests,
  saved,
  shell,
  showClip,
  size,
  sleep,
  test,
  touch,
  touchField,
  touchInMenu,
  until,
  waitFor,
} from './phone.mjs'

const FOLDER = '/sdcard/Kites'
const inFolder = () => shell(`ls ${FOLDER} 2>/dev/null || true`).split(/\r?\n/).filter(Boolean)
/** At the end of what stands in the field already. */
async function addToName(words) {
  await touchField('Name')
  shell('input keyevent KEYCODE_MOVE_END')
  shell(`input text '${words.replaceAll(' ', '%s')}'`)
  await sleep(500)
}
async function rename(title, words) {
  await goHome()
  await touchInMenu(title, `Change name: ${title}`)
  await addToName(words)
  picture('change-name')
  const isButton = /^Change name$/
  shell('input keyevent KEYCODE_ENTER')
  await until(() => !find(isButton), 'the end of the question', 20)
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
  await rename('Local: clip one', ' two')
  const files = saved().filter((name) => name.startsWith('Local clip one'))
  check(/^Local clip one two \[localvid_01\][^,]*\.\w+$/.test(files.join()), files.join())
})

/** Android's own picker. It begins somewhere else on each version. */
async function chooseFolder() {
  shell(`mkdir -p ${FOLDER}`)
  await openSettings(/^Save to/)
  await touch('Change folder')
  await sleep(3000)
  if (!find('Kites')) {
    await touch(/^show roots$/i)
    await touch(/^(sdk_|Android SDK)/i)
  }
  await touch('Kites', 20)
  await sleep(1000)
  picture('own-folder')
  const use = /^(use this folder|allow access to[^]*)$/i
  if (find(use)) await touch(use)
  else {
    // Android 10 does not always describe this wide button at the bottom.
    const { width, height } = size()
    shell(`input tap ${width >> 1} ${Math.round(height * 0.92)}`)
  }
  await touch(/^allow$/i, 20)
  await waitFor(/Kites/, 20)
}

test('gives a video in a folder of the user another name, and does not take one that is there', async () => {
  await chooseFolder()
  await showClip()
  await pressDownload()
  await waitFor('Saved and checked', 90)
  await until(() => inFolder().length === 1, 'the file in the folder', 20)
  const [file] = inFolder()
  const ending = /\.\w+$/.exec(file)[0]
  shell(`echo mine > '${FOLDER}/Local clip three [localvid_01]${ending}'`)
  await rename('Local: clip', ' three')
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
  shell(`rm -rf ${FOLDER}`)
})

await runTests('names')
