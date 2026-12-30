// What people choose behind Options, through the pages of the app. Whether the files are right inside is tested in
// tests/device, and here in what a file has or lacks.
import { execFileSync } from 'node:child_process'
import {
  allowNotifications,
  check,
  closeOptions,
  find,
  look,
  openOption,
  openSettings,
  picture,
  press,
  pressDownload,
  restart,
  runTests,
  saved,
  shell,
  showClip,
  test,
  touch,
  touchBelow,
  turn,
  until,
  waitFor,
} from './phone.mjs'
import { closeKeyboard, openKeyboard, typeInto } from './typing.mjs'

allowNotifications()

/** Presses Download and answers with the names of what is new in the folder. */
async function download() {
  const before = saved()
  await pressDownload()
  await waitFor('Saved and checked', 120)
  return saved().filter((name) => !before.includes(name))
}
const inside = (name) =>
  execFileSync('adb', ['exec-out', `cat '/sdcard/Download/Grabmux/${name}'`], { maxBuffer: 64e6 })
const count = (bytes, words) => bytes.toString('latin1').split(words).length - 1

/** In place of the time that stands in the field. */
async function writeTime(field, time) {
  const hasKeyboard = await openKeyboard(field)
  shell(`input keyevent KEYCODE_MOVE_END${' KEYCODE_DEL'.repeat(6)}`)
  shell(`input text ${time}`)
  const isThere = ({ words, type }) => type.endsWith('EditText') && words.includes(time)
  await until(() => look().some(isThere), `${field}: ${time}`, 20)
  // Back would leave the page otherwise.
  if (hasKeyboard) await closeKeyboard()
}

test('saves a part, with the times that were typed', async () => {
  await restart()
  await showClip()
  await openOption(/^Only a part: Whole video/)
  await writeTime('Start', '0:01')
  await writeTime('End', '0:02')
  await waitFor(/^0:01 of 0:03/)
  picture('part')
  await closeOptions()
  await waitFor(/0:01 to 0:02/)
  const files = await download()
  check(/\(0m01s to 0m02s\)[^,]*\.mp4$/.test(files.join()), `Saved: ${files.join()}`)
})

test('saves one file for each chapter that is wanted', async () => {
  await restart('?chapters')
  await showClip()
  await openOption(/^One file for each chapter: Off/)
  await turn('One file for each chapter', true)
  await waitFor('Saves 3 files.')
  await touchBelow('One')
  await waitFor('Saves 2 files.')
  picture('chapters')
  await closeOptions()
  const [folder, ...others] = await download()
  check(folder && others.length === 0, `Saved: ${[folder, ...others].join()}`)
  const files = shell(`ls '/sdcard/Download/Grabmux/${folder}'`).split(/\r?\n/).filter(Boolean)
  check(files.join() === '02 - Two.mp4,03 - Two.mp4', `In ${folder}: ${files.join()}`)
})

test('saves the picture and the description beside a video, and the details without it', async () => {
  await restart()
  await showClip()
  await openOption(/^Extra files: Nothing/)
  await touch('Preview picture')
  await touch('Description and link')
  picture('extras')
  await closeOptions()
  const endings = (files) =>
    files
      .map((name) => name.split('.').at(-1))
      .sort()
      .join()
  const beside = await download()
  check(endings(beside) === 'jpg,mp4,txt', `Saved: ${beside.join()}`)

  await restart()
  await showClip()
  await openOption(/^Extra files: Nothing/)
  await touch('Details file')
  await touchBelow('Only these files, without the video')
  await closeOptions()
  await waitFor('Grabmux saves only the details file, without the video.')
  const alone = await download()
  check(endings(alone) === 'json', `Saved: ${alone.join()}`)
})

test('keeps to the largest size that was chosen', async () => {
  await restart()
  await showClip()
  await openOption(/^Largest file size: Any size/)
  await touch('Another size')
  await typeInto('Largest file size in MB', '2')
  picture('size-limit')
  await closeKeyboard()
  await closeOptions()
  await waitFor(/up to 2 MB/i)
  const files = await download()
  check(files.length === 1 && files[0].endsWith('.mp4'), `Saved: ${files.join()}`)
})

test('puts two languages of the sound into one file', async () => {
  await restart('?languages')
  await showClip()
  await openOption(/^Language of the sound: English \(original\)$/)
  await touch('German (dubbed)')
  picture('languages')
  await closeOptions()
  await waitFor(/English \(original\), German \(dubbed\)/)
  const files = await download()
  check(files.length === 1, `Saved: ${files.join()}`)
  // Each track of an MP4 file says what it holds.
  const tracks = count(inside(files[0]), 'soun')
  check(tracks === 2, `${tracks} tracks with sound in ${files[0]}`)
})

test('keeps choices under a name, uses them for the next video and deletes them', async () => {
  await restart()
  await showClip()
  await touch(/^Plays anywhere, /)
  await openOption(/^Preset: Own choices/)
  await touchBelow('Save as preset')
  await typeInto('Name of the preset', 'Kites')
  await closeKeyboard()
  await touchBelow('Save preset')
  await until(() => !find('Save preset'), 'the end of the name', 20)
  picture('preset')
  await closeOptions()

  await restart()
  await showClip()
  await openOption(/^Preset: None/)
  await touch('Kites')
  await closeOptions()
  await waitFor(/^Options: Kites/)
  const files = await download()
  check(files.length === 1 && files[0].endsWith('.mp4'), `Saved: ${files.join()}`)

  await openSettings(/^Presets: 4$/)
  await touchBelow('Change: Kites')
  await touchBelow('Delete preset')
  await until(() => !find('Change: Kites') && find('Change: Music'), 'the end of the preset', 20)
})

test('writes the details into the file, or leaves them out', async () => {
  const save = async () => {
    await restart()
    await showClip()
    const [file] = await download()
    return count(inside(file), 'Grabmux tests')
  }
  check((await save()) > 0, 'The file does not name the channel')
  await openSettings(/^Inside the file: /)
  await turn('Details in the file', false)
  picture('inside-the-file')
  const times = await save()
  await openSettings(/^Inside the file: /)
  await turn('Details in the file', true)
  check(times === 0, 'The file still names the channel')
})

test('asks before it tells SponsorBlock anything, and stays off after a no', async () => {
  await restart()
  await openSettings(/^Sponsor parts: Leave them in/)
  // The line behind the page has the same words as its field.
  press(look().findLast(({ words }) => words.includes('Leave them in')).box)
  await touch('Remove')
  await waitFor(/^For this, Grabmux asks SponsorBlock/)
  picture('sponsor-question')
  await touchBelow('Leave it off')
  await until(() => !find('Ask SponsorBlock'), 'the end of the question', 20)
  await waitFor('Leave them in')
})

await runTests('options')
