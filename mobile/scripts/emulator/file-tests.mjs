// What is taken along in files of its own, what Grabmux remembers, and what can be deleted again. Android's own
// pages for files are a little different in each version.
import {
  allowNotifications,
  check,
  find,
  goHome,
  openDownloads,
  openLink,
  openSettings,
  picture,
  press,
  pressDownload,
  restart,
  runTests,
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

allowNotifications()
const DOWNLOADS = '/sdcard/Download'
const filesIn = (ending) =>
  shell(`ls ${DOWNLOADS}/*.${ending} 2>/dev/null || true`).split(/\r?\n/).filter(Boolean)

async function openDownloadsInPicker() {
  await touch(/^show roots$/i)
  await touch(/^downloads$/i)
}
/** Android's page for a new file. It answers with the name of the file. */
async function saveInPicker(ending) {
  const before = filesIn(ending)
  const isSaved = () => filesIn(ending).some((name) => !before.includes(name))
  await waitFor(/^save$/i, 30)
  await openDownloadsInPicker()
  await touch(/^save$/i)
  // Android 10 does not hear a press while its list of places is still closing.
  const pressAgain = async () => {
    if (isSaved()) return true
    const button = find(/^save$/i)
    if (button) press(button.box)
    await sleep(2000)
    return isSaved()
  }
  await sleep(2000)
  await until(pressAgain, `the new .${ending} file`, 30)
  return filesIn(ending).find((name) => !before.includes(name))
}
async function chooseInPicker(name) {
  await sleep(2500)
  if (!find(name)) await openDownloadsInPicker()
  picture('choose-file')
  await touch(name, 60)
}
const nameOf = (path) => path.split('/').at(-1)

async function saveClip() {
  await showClip()
  await pressDownload()
  await waitFor('Saved and checked', 90)
}

test('still knows a video that was taken out of the list, until it has to forget it', async () => {
  await startOver()
  await saveClip()
  await showClip()
  await waitFor(/^You saved this video today/)
  await goHome()
  await touchInMenu('Local: clip', /^Remove from list/)
  await until(() => !find('More: Local: clip'), 'the end of the entry', 20)
  await showClip()
  await waitFor(/^You saved this video /)
  picture('saved-before')
  await openSettings(/^Videos you saved before: 1$/)
  await touchBelow('Forget these videos')
  await waitFor(/No such video is known now/)
  await showClip()
  await sleep(1000)
  check(!find(/^You saved this video /), 'Grabmux still knows the video')
})

test('takes the list and the settings to another phone in one file', async () => {
  shell(`rm -f ${DOWNLOADS}/*.json`)
  await startOver()
  await saveClip()
  await openSettings(/^Move to another device/)
  await touchBelow('Save a copy')
  const file = nameOf(await saveInPicker('json'))
  await waitFor(/^The copy is saved\. It has 1 saved video, /)
  picture('copy-saved')
  // As on another phone, where nothing was saved yet.
  await startOver()
  check(!find('More: Local: clip'), 'The list is not empty')
  await openSettings(/^Move to another device/)
  await touchBelow('Open a copy')
  await chooseInPicker(file)
  await waitFor('Add this copy?', 30)
  picture('copy-opened')
  await touch('Add')
  await waitFor(/^1 saved video added\./, 30)
  await goHome()
  await waitFor('More: Local: clip', 20)
})

test('writes the saved videos into a text file, and reads links from one', async () => {
  shell(`rm -f ${DOWNLOADS}/*.txt`)
  await restart()
  await openSettings(/^Links from a text file/)
  await touchBelow('Save the history')
  const file = await saveInPicker('txt')
  await waitFor('Saved 1 link.')
  const text = shell(`cat '${file}'`)
  check(/^https:\/\/.*localvid_01/m.test(text), `In the file: ${text}`)

  const lines = ['# kites', 'https://youtu.be/othervid_01', 'https://example.com/video']
  shell(`printf '%s\\n' ${lines.map((line) => `'${line}'`).join(' ')} > ${DOWNLOADS}/kites.txt`)
  await touchBelow('Open a file')
  await chooseInPicker(/^kites\.txt/)
  await waitFor('1 video for the queue', 30)
  await waitFor('https://example.com/video')
  picture('links-from-file')
})

test('follows a playlist, looks for new videos in it and lets it go again', async () => {
  await restart()
  openLink('https://www.youtube.com/playlist?list=PLrAXtmErZgOeiKm4sgNOknGvNjby9efdf')
  await waitFor('Grabmux tests, 1 video', 60)
  await touchBelow('Follow this playlist')
  await waitFor('Only when I ask')
  picture('follow')
  await touch('Follow')
  await openDownloads()
  await touchBelow(/^Following: 1$/)
  await waitFor('What was in it when you followed it does not count as new.')
  await touch('Look for new videos: Local list')
  await waitFor(/^Nothing new\. Grabmux looked /, 60)
  picture('following')
  await touch('Change: Local list')
  await touchBelow('Remove list')
  await touchBelow('Yes, remove list')
  await waitFor(/^Follow a channel, playlist or profile, /, 20)
})

test('shows a sign-in that is saved, and deletes it', async () => {
  await restart('?signin')
  await openSettings(/^Sign-ins: YouTube$/)
  picture('sign-in')
  await touchBelow('Delete sign-in: YouTube')
  await until(() => !find('Delete sign-in: YouTube'), 'the end of the sign-in', 20)
  await restart()
  await openSettings()
  await touchBelow(/^Sign-ins: None$/)
})

await runTests('files')
