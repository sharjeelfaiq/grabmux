// Statuses of WhatsApp. The app is an empty one with the same name, and the folder is made up.
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
import {
  allowFolder,
  APP,
  adb,
  api,
  check,
  find,
  look,
  picture,
  restart,
  runTests,
  saved,
  shell,
  size,
  sleep,
  test,
  touch,
  until,
  waitFor,
} from './phone.mjs'
import { isSilent, plays, swipe } from './playing.mjs'
import { dragOver } from './fingers.mjs'
import { isPart, placeOf, swipeAside } from './swiping.mjs'

// These tests delete the folder of WhatsApp and saved statuses, which could be real on a phone.
if (!adb('get-serialno').startsWith('emulator-')) throw new Error('Only for an emulator')

const here = import.meta.dirname
// Android 11 moved the folders of all apps.
const place = (app, name) =>
  api >= 30 ? `/sdcard/Android/media/${app}/${name}` : `/sdcard/${name}`
const WHATSAPP = place('com.whatsapp', 'WhatsApp')
const BUSINESS = place('com.whatsapp.w4b', 'WhatsApp Business')
const STATUSES = `${WHATSAPP}/Media/.Statuses`
const VIDEO = join(here, '../../tests/device/media/whole.mp4')
const PHOTO = join(here, 'status-photo.jpg')
const DOWNLOADS = '/sdcard/Download/Grabmux'
const LARGE_MB = 700

function put(file, folder, name, time) {
  shell(`mkdir -p '${folder}'`)
  // The shell of the phone would take the space in "WhatsApp Business" for an end.
  adb('push', file, '/sdcard/Download/status')
  shell(`mv /sdcard/Download/status '${folder}/${name}' && touch -t ${time} '${folder}/${name}'`)
}
const tiles = () =>
  look().flatMap(({ words }) => words.filter((text) => /^(Photo|Video), /.test(text)))
const sums = (folder) => shell(`cd '${folder}' && md5sum *`)
/** All files of Grabmux in Downloads with their sizes, also hidden ones. */
const files = () =>
  shell(`cd ${DOWNLOADS} && find . -type f -exec stat -c '%s %n' {} +`)
    .split(/\r?\n/)
    .filter(Boolean)
    .sort()
const ours = () => saved().filter((name) => name.startsWith('WhatsApp Status'))

const choose = (name) => touch(`Choose: ${name}`)
async function openStatuses() {
  await restart()
  await touch('WhatsApp Status', 20)
}
/** The two buttons of Android's own picker, which opens in the right folder. */
async function allow(button = 'Choose the folder') {
  await touch(button, 20)
  await sleep(3000)
  picture('status-picker')
  await allowFolder()
}

test('shows no button without WhatsApp', async () => {
  await restart()
  check(!find('WhatsApp Status'), 'There is a button for statuses')
  execFileSync('bash', [join(here, 'stand-in.sh'), 'com.whatsapp'], { stdio: 'inherit' })
})

test('asks once for the folder, and shows photos and videos with the newest first', async () => {
  // Saves of an earlier run on this emulator would be counted too.
  shell(`cd ${DOWNLOADS} 2>/dev/null && rm -f 'WhatsApp Status'*; true`)
  put(PHOTO, STATUSES, 'photo.jpg', '202612251000')
  put(VIDEO, STATUSES, 'video.mp4', '202612251100')
  put(PHOTO, `${WHATSAPP}/accounts/1001/Media/.Statuses`, 'second.jpg', '202612251200')
  put(PHOTO, `${WHATSAPP}/Media/WhatsApp Images`, 'chat.jpg', '202612251300')
  shell(`echo voice > ${STATUSES}/voice.opus; touch ${STATUSES}/.nomedia`)
  // A folder granted by an earlier run would open the list at once, without the picker. Clearing the
  // app resets its saved folder, so that the first-time selection is tested.
  shell(`pm clear ${APP}`)
  await restart()
  await touch('I understand')
  await openStatuses()
  await allow()
  await until(() => tiles().length === 3, 'three statuses', 30)
  check(
    tiles()
      .map((text) => text.split(',')[0])
      .join() === 'Photo,Video,Photo',
    tiles().join(),
  )
  await sleep(2000)
  picture('statuses')
  check(!find('No picture'), 'A small picture is missing')
  await openStatuses()
  await until(() => tiles().length === 3, 'the statuses without another question', 30)
})

test('shows only the videos or only the photos', async () => {
  const kinds = () =>
    tiles()
      .map((text) => text.split(',')[0])
      .join()
  await touch('Videos')
  await until(() => kinds() === 'Video', 'only the video', 20)
  picture('statuses-videos')
  await touch('Photos')
  await until(() => kinds() === 'Photo,Photo', 'only the photos', 20)
  await touch('All')
  await until(() => tiles().length === 3, 'all statuses again', 20)
})

test('opens a status with a tap, plays it from the folder of WhatsApp, and copies nothing', async () => {
  const [photo, video] = tiles()
  const before = files().join()
  await touch(photo)
  await waitFor('Ask the person who posted it before you share it.', 20)
  await waitFor('Save')
  picture('status-photo-open')
  swipe('up')
  // The player reads the file of WhatsApp itself, which no other test shows.
  await plays()
  picture('status-video-open')
  const { width, height } = size()
  shell(`input tap ${width >> 1} ${Math.round(height * 0.4)}`)
  await isSilent()
  await waitFor(video.replace(/, saved$/, ''))
  check(!find('This phone cannot play this video. You can still save it.'), 'It was not played')
  check(files().join() === before, 'Looking at it has copied a file')
  shell('input keyevent KEYCODE_BACK')
  await until(() => tiles().length === 3, 'the statuses again', 20)
})

test('lies between Saved and Downloading for a swipe, and keeps the place in its list', async () => {
  await openStatuses()
  await until(() => tiles().length > 0, 'the statuses', 30)
  swipeAside('left')
  await isPart('Downloading')
  swipeAside('right')
  await isPart('Statuses', 'WhatsApp Status')
  await until(() => tiles().length > 0, 'the statuses again', 30)
  picture('swiped-to-statuses')
  swipeAside('right')
  await isPart('Saved')
  swipeAside('left')
  await isPart('Statuses', 'WhatsApp Status')
})

test('leaves the choosing with Back before it leaves the page', async () => {
  await choose(tiles()[0])
  await waitFor('1 chosen')
  shell('input keyevent KEYCODE_BACK')
  await until(() => !find('1 chosen'), 'the end of choosing', 20)
  check(tiles().length === 3, tiles().join())
})

test('chooses all on the way of a finger that held one', async () => {
  const all = tiles()
  dragOver(placeOf(all[0]), placeOf(all[2]))
  await waitFor('3 chosen')
  shell('input keyevent KEYCODE_BACK')
  await until(() => !find('3 chosen'), 'the end of choosing', 20)
})

test('saves two of them unchanged and marks them', async () => {
  const before = sums(STATUSES)
  const all = tiles()
  await choose(all[1])
  // Once one is chosen, a tap on the picture chooses too.
  await touch(all[2])
  await touch('Save 2')
  await waitFor('Saved 2 files. They are under Saved.', 30)
  picture('statuses-saved')
  check(tiles().filter((text) => text.endsWith(', saved')).length === 2, tiles().join())
  check(sums(STATUSES) === before, "WhatsApp's own files were changed")
  check(ours().length === 2, ours().join())
  for (const name of ours()) {
    const sum = shell(`md5sum '/sdcard/Download/Grabmux/${name}'`).split(' ')[0]
    check(before.includes(sum), `${name} is not the same`)
  }
  shell('input keyevent KEYCODE_BACK')
  await waitFor(/^WhatsApp Status 2/, 20)
  picture('statuses-in-history')
  // A saved photo opens in the same place, and the saved video follows it.
  await touch(/^Open photo: WhatsApp Status/)
  await waitFor('Options')
  check(!find(/^0:0\d \/ /), 'A photo has no position')
  picture('saved-photo-open')
  swipe('up')
  await plays()
  shell('input keyevent KEYCODE_BACK')
  await isSilent()
  await waitFor(/^Open photo: WhatsApp Status/, 20)
})

test('never overwrites a file, and explains a status that has disappeared', async () => {
  await openStatuses()
  await until(() => tiles().length === 3, 'the statuses', 30)
  const [, video, photo] = tiles()
  await choose(video)
  await touch(photo)
  shell(`rm ${STATUSES}/video.mp4`)
  await touch('Save 2')
  await waitFor(/^This status is not there any more/, 30)
  picture('status-gone')
  check(ours().length === 3, ours().join())
  check(tiles().length === 2, tiles().join())
})

test('explains a full phone, and leaves no broken file', async () => {
  const large = `${STATUSES}/large.mp4`
  const filler = '/data/local/tmp/grabmux-filler'
  const free = () => Number(/\s(\d+)\s+\d+%/.exec(shell('df -k /data'))?.[1])
  const before = files()
  // The shared storage of Android 10 knows no fallocate.
  shell(`truncate -s ${LARGE_MB}M ${large}`)
  await openStatuses()
  await until(() => tiles().length === 3, 'the large video', 30)
  try {
    shell(`fallocate -l ${(free() - 400_000) * 1024} ${filler}`)
    await choose(tiles().find((text) => text.startsWith('Video')))
    await touch('Save 1')
    await waitFor('The phone is full. Free some space, then save again.', 90)
    picture('status-phone-is-full')
  } finally {
    shell(`rm -f ${filler}`)
  }
  check(files().join() === before.join(), files().join())
})

test('leaves nothing of a copy during which the app was ended', async () => {
  const { box } = await waitFor('Save 1')
  const before = files()
  // One command on the phone, because the copy can be over before a second one arrives.
  shell(
    [
      `cd ${DOWNLOADS}`,
      `input tap ${(box.left + box.right) >> 1} ${(box.top + box.bottom) >> 1}`,
      `for i in $(seq 400); do [ $(find . -type f | wc -l) -gt ${before.length} ] && break; sleep 0.05; done`,
      `am force-stop ${APP}`,
    ].join('; '),
  )
  // Only a copy that was cut off proves that the cleanup is tested. Its size shows that, because
  // Android 10 gives it no name with ".pending".
  const cut = files().filter((file) => !before.includes(file))
  check(cut.length === 1 && parseInt(cut[0]) < LARGE_MB * 2 ** 20, `Not cut off: ${cut.join()}`)
  await openStatuses()
  await until(() => files().join() === before.join(), 'the end of the unfinished file', 30)
  shell(`rm -f ${STATUSES}/large.mp4`)
})

test('has a folder of its own for WhatsApp Business, and saves a status that is open', async () => {
  execFileSync('bash', [join(here, 'stand-in.sh'), 'com.whatsapp.w4b'], { stdio: 'inherit' })
  put(PHOTO, `${BUSINESS}/Media/.Statuses`, 'offer.jpg', '202612251000')
  await openStatuses()
  await touch('WhatsApp Business', 20)
  await allow()
  await until(() => tiles().length === 1, 'the status of WhatsApp Business', 30)
  picture('statuses-business')
  // Only what is saved can be marked, shared and sorted.
  await touch(tiles()[0])
  await waitFor('Save')
  check(!find('Favourite') && !find('Share'), 'There is more than Save')
  picture('status-before-saving')
  await touch('Save')
  await touch('Favourite', 30)
  await until(() => find('Favourite')?.isOn, 'the filled heart', 20)
  for (const name of ['Share', 'Collections']) await waitFor(name)
  // Only a video has them, as long as it is shown among the statuses.
  check(!find('Options'), 'A photo has options')
  check(!find('Save'), 'It can be saved again')
  picture('status-after-saving')
})

test('explains a folder without statuses, one that is gone, and an access taken back', async () => {
  shell(`rm -rf ${WHATSAPP}/accounts ${STATUSES}/*`)
  await openStatuses()
  await waitFor(/^There is nothing here yet/, 20)
  shell(`rm -rf ${WHATSAPP}`)
  await openStatuses()
  await waitFor('No folder with statuses was found.', 20)
  shell('pm clear com.android.externalstorage')
  await openStatuses()
  await waitFor('Grabmux may no longer look into the folder of WhatsApp.', 20)
  picture('status-access-taken-back')
})

await runTests('statuses')
