// Playlists, and the folders of files. The list of tests/video-info.ts has one video, the clip.
import {
  APP,
  addToQueue,
  api,
  check,
  control,
  find,
  goHome,
  hasTransferJob,
  isWorking,
  look,
  notices,
  open,
  openSettings,
  picture,
  pressDownload,
  restart,
  runTests,
  share,
  shell,
  showClip,
  test,
  touch,
  touchBelow,
  until,
  waitFor,
} from './phone.mjs'

// The tests before refused notifications, and Android would ask again over the app.
if (api >= 33) shell(`pm grant ${APP} android.permission.POST_NOTIFICATIONS`)

const FOLDER = "'/sdcard/Download/Grabmux/Local list'"
const inFolder = () => shell(`ls ${FOLDER} 2>/dev/null || true`).split(/\r?\n/).filter(Boolean)

async function showList() {
  await goHome()
  share('https://www.youtube.com/playlist?list=PLrAXtmErZgOeiKm4sgNOknGvNjby9efdf')
  await waitFor('Local list', 60)
  await waitFor('Grabmux tests, 1 video')
}

test('puts a playlist into the queue as one row, and takes it out again', async () => {
  await restart()
  await showList()
  picture('playlist')
  await touch('None')
  await touchBelow(/^1\. Local: clip/)
  await addToQueue()
  await waitFor(/^Added to the queue: 1 video/)
  // This message goes away by itself after some seconds, and then everything below it moves up.
  await until(() => find('Next') && !find(/^Added to the queue: /), 'the end of the message', 20)
  await touchBelow('Show 1 video')
  await waitFor('Hide the videos')
  picture('playlist-in-queue')
  await touchBelow('More: Local list')
  await touch('Remove all: Local list')
  await waitFor(/^Removed from the queue: Local list/)
})

test('saves a playlist into its own folder, with a number', async () => {
  await showList()
  // The tests before saved this video, so it has no tick.
  await touch('All')
  await touch('Filter and order')
  await touchBelow('Number the files in the order of the playlist')
  await touch('Done')
  await touch('Download 1 video')
  await until(() => inFolder().length === 1, 'the file in the folder of the playlist', 120)
  const [file] = inFolder()
  check(/^1 - Local.* clip.*\.mp4$/.test(file), `Saved as ${file}`)
  // It is in Android's list of files like every other one.
  const list = 'content query --uri content://media/external/video/media --projection relative_path'
  check(/relative_path=Download\/Grabmux\/Local list\//.test(shell(list)), 'Android lacks the file')
})

test('waits when Android ends the work of this day, and goes on when it is opened', async () => {
  if (api < 35) return 'This Android has no such limit'
  // A long transfer has no limit, but Android stops it while the phone is hot and another app is in
  // front. Then Grabmux goes on with the kind of work that has one.
  shell('cmd thermalservice override-status 3')
  const limit = 'activity_manager data_sync_fgs_timeout_duration'
  await showList()
  await control('slow=300')
  // Otherwise Google's services bring back the usual six hours whenever they look for settings.
  shell('device_config set_sync_disabled_for_tests until_reboot')
  shell(`device_config put ${limit} 15000`)
  try {
    await touch('All')
    await touch('Download 1 video')
    await until(isWorking, 'the start of the work')
    shell('input keyevent KEYCODE_HOME')
    await until(() => !hasTransferJob(), 'the end of the long transfer', 30)
    await until(() => !isWorking(), 'the end that Android sets', 90)
    await until(() => /Open Grabmux to go on/.test(notices()), 'what the notification says', 20)
    picture('time-is-over')
  } finally {
    shell(`device_config delete ${limit}`)
    shell('device_config set_sync_disabled_for_tests none')
    shell('cmd thermalservice reset')
  }
  await control('')
  open()
  await until(() => inFolder().length === 2, 'the saved video', 120)
})

test('sorts files into folders, and gives them the day they were published', async () => {
  /** The switch itself, and not its name beside it. */
  const turn = async (name) => {
    await touchBelow(name)
    const isSwitch = ({ words, type }) => type.endsWith('Switch') && words.includes(name)
    const { left, top, right, bottom } = look().find(isSwitch).box
    shell(`input tap ${(left + right) >> 1} ${(top + bottom) >> 1}`)
  }
  const folders = ['Folder for each site', 'Folder for each channel']
  await restart()
  await openSettings(/^Names and folders/)
  for (const name of folders) await turn(name)
  picture('names-and-folders')
  await touchBelow('Day of the download')
  await touch('Day it was published')
  await showClip()
  await pressDownload()
  await waitFor('Saved and checked', 90)
  const folder = "'/sdcard/Download/Grabmux/YouTube/Grabmux tests'"
  const [day] = shell(`stat -c %y ${folder}/*`).split(' ')
  check(day === '2026-12-24', `The file is from ${day}`)

  await openSettings(/^Names and folders/)
  for (const name of folders) await turn(name)
  await touchBelow('Day it was published')
  await touch('Day of the download')
})

await runTests('lists')
