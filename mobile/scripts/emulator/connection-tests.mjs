// What the app does when the connection is lost, comes back, or costs data.
import {
  APP,
  allowNotifications,
  api,
  check,
  control,
  find,
  isWorking,
  look,
  notices,
  openSettings,
  picture,
  pressDownload,
  restart,
  runTests,
  saved,
  scrollTo,
  shell,
  showClip,
  sleep,
  start,
  test,
  touch,
  until,
  waitFor,
} from './phone.mjs'

allowNotifications()

test('waits for the internet and goes on when it is back', async () => {
  await restart()
  const before = saved().length
  await showClip()
  await control('slow=1')
  await pressDownload()
  await waitFor(/^\d+%$/, 60)
  shell('svc wifi disable')
  shell('svc data disable')
  try {
    await waitFor(/^The connection was lost\. Trying again/, 90)
    picture('no-internet')
  } finally {
    shell('svc wifi enable')
    shell('svc data enable')
  }
  await control('')
  // If it was away for long enough, the video goes on in the queue.
  await until(() => saved().length === before + 1, 'the saved video', 180)
  // Ended before it has noted that file, the app would have complete files left. The next test needs a
  // download that takes long.
  await until(() => !isWorking(), 'the end of the work', 30)
})

test('goes on with one press after the phone has stopped Grabmux', async () => {
  await restart()
  const before = saved().length
  await showClip()
  // It never ends by itself, because a slow virtual phone may look only after some seconds.
  await control('stalls=1')
  await pressDownload()
  await waitFor(/^\d+%$/, 60)
  const id = shell(`pidof ${APP}`).trim()
  // As Android does it when it needs the memory.
  shell(`su 0 kill -9 ${id}`)
  await until(() => shell(`pidof ${APP} || true`).trim() !== id, 'the end of the app', 15)
  await control('')
  await sleep(2000)
  await start()
  // Before version 11, Android does not say who it was.
  await waitFor(api >= 30 ? /^Your phone stopped Grabmux / : /^Grabmux was stopped /, 30)
  if (api >= 30) {
    await touch('How to prevent it')
    await waitFor('Open settings for Grabmux')
  }
  picture('cut-off')
  check(saved().length === before, 'It went on by itself')
  await touch('Continue all')
  await until(() => saved().length === before + 1, 'the saved video', 180)
  await until(() => !isWorking(), 'the end of the work', 30)
})

test('repairs yt-dlp when it was damaged while Grabmux is open', async () => {
  await restart()
  // The first video prepares the programs.
  const saveClip = async () => {
    const before = saved().length
    await showClip()
    await pressDownload()
    await until(() => saved().length === before + 1, 'the saved video', 180)
    await until(() => !isWorking(), 'the end of the work', 30)
  }
  await saveClip()
  const engine = `/data/data/${APP}/files/engine`
  const change = (command) => shell(`su 0 sh -c '${command}'`)
  const size = () => change(`wc -c ${engine}/python-*/yt-dlp`).trim().split(' ')[0]
  const whole = size()
  // Also what was unpacked from it, or the damage would not be noticed.
  change(`for file in ${engine}/python-*/yt-dlp; do echo damaged > $file; done`)
  change(`rm -rf /data/data/${APP}/files/yt-dlp/unpacked`)
  check(size() !== whole, 'It was not damaged')
  await saveClip()
  check(size() === whole, `yt-dlp has ${size()} bytes, not ${whole}`)
})

async function switchOnlyWifi() {
  await openSettings()
  // Its words are beside it. The switch has the same name, and is the last one with it.
  await scrollTo('Download only on Wi-Fi')
  const { box } = look().findLast(({ words }) => words.includes('Download only on Wi-Fi'))
  shell(`input tap ${(box.left + box.right) >> 1} ${(box.top + box.bottom) >> 1}`)
  await sleep(1000)
}

test('waits for Wi-Fi with its files, and goes on by itself when Wi-Fi is back', async () => {
  await restart()
  const before = saved().length
  await switchOnlyWifi()
  picture('only-wifi')
  await showClip()
  await control('slow=1')
  await pressDownload()
  await waitFor(/^\d+%$/, 60)
  shell('svc wifi disable')
  try {
    // For a moment there is no connection at all, until Android has switched to mobile data.
    await waitFor(/^Waiting for Wi-Fi\. This connection can cost data\./, 60)
    picture('waits-for-wifi')
    // Android takes the notification away for a second while it changes from one kind of work to the other.
    await until(() => /Waiting for Wi-Fi/.test(notices()), 'the notification that says why', 15)
    check(saved().length === before, 'It was saved with mobile data')
    await control('')
  } finally {
    shell('svc wifi enable')
  }
  // It went on in the queue, which says nothing more about a video that was saved.
  await until(() => saved().length === before + 1, 'the saved video', 120)
  await until(() => !find(/^Waiting for Wi-Fi/), 'the end of the waiting')
  await until(() => !isWorking(), 'the end of the service')
})

test('saves one video with mobile data when the person allows it', async () => {
  shell('svc wifi disable')
  try {
    // It keeps running with the setting from the test before.
    const before = saved().length
    await showClip()
    await pressDownload()
    await waitFor(/^Local: clip, about /, 60)
    await touch('Download this one now', 60)
    await until(() => saved().length === before + 1, 'the saved video', 120)
  } finally {
    shell('svc wifi enable')
  }
  await switchOnlyWifi()
})

test('has a speed limit that can be taken away while a video is downloaded', async () => {
  const before = saved().length
  await openSettings(/^Speed limit/)
  await touch('Speed limit, in MB per second')
  shell('input text 0.1')
  shell('input keyevent KEYCODE_BACK')
  await sleep(1000)
  picture('speed-limit')
  await showClip()
  await control('slow=1')
  await pressDownload()
  await waitFor(/^Limited to 0\.1 MB per second/, 60)
  picture('limited')
  await touch('No limit for this one')
  await until(() => !find(/^Limited to/), 'the end of the limit')
  await control('')
  await until(() => saved().length === before + 1, 'the saved video', 120)
})

await runTests('connection')
