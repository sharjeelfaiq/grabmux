// What the app does when the connection is lost, comes back, or costs data.
import {
  APP,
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
  shell,
  showClip,
  sleep,
  test,
  touch,
  touchBelow,
  until,
  waitFor,
} from './phone.mjs'

// The tests before refused notifications, and Android would ask again over the app.
if (api >= 33) shell(`pm grant ${APP} android.permission.POST_NOTIFICATIONS`)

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
  await waitFor('Saved and checked', 180)
  check(saved().length === before + 1, 'The video was not saved')
})

async function switchOnlyWifi() {
  await openSettings('Internet')
  // Its words are beside it. The switch has the same name, and is the last one with it.
  await waitFor('Download only on Wi-Fi')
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
    check(/Waiting for Wi-Fi/.test(notices()), 'The notification does not say why')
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
  await openSettings('Internet')
  await touchBelow('Speed limit, in MB per second')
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
