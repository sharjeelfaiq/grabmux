// The functions of the desktop app, one by one. The numbers are in docs/android/requirements.md.
import {
  APP,
  api,
  check,
  control,
  isWorking,
  open,
  picture,
  pressDownload,
  restart,
  runTests,
  saved,
  share,
  shell,
  showClip,
  sleep,
  test,
  touch,
  touchBelow,
  until,
  waitFor,
} from './phone.mjs'

test('saves only the sound', async () => {
  await restart()
  const before = saved()
  await showClip()
  await touch(/^Audio only/)
  await pressDownload()
  await waitFor('Saved and checked', 90)
  const [file] = saved().filter((name) => !before.includes(name))
  check(/\.(webm|opus|m4a)$/.test(file), `Saved as ${file}`)
})

test('saves subtitles beside the video', async () => {
  const before = saved()
  await showClip()
  await touchBelow('Choose subtitles')
  await touchBelow('English')
  picture('subtitles')
  await pressDownload()
  await waitFor('Saved and checked', 90)
  await waitFor(/^Subtitles beside the video: English/)
  const files = saved().filter((name) => !before.includes(name))
  check(files.length === 2, `Saved: ${files.join(', ')}`)
  const [text, video] = files.sort(
    (a, b) => Number(b.endsWith('.srt')) - Number(a.endsWith('.srt')),
  )
  check(/\.en\.srt$/.test(text) && /\.mp4$/.test(video), `Saved: ${files.join(', ')}`)
})

test('saves an MKV file in the best quality with subtitles inside', async () => {
  // The app remembers the choices of the last test for the same link.
  await restart()
  const before = saved()
  await showClip()
  await touch(/^Best quality/)
  await touchBelow('MKV')
  await touchBelow('Choose subtitles')
  await touchBelow('English')
  await touchBelow('Inside the video file')
  await pressDownload()
  await waitFor('Saved and checked', 90)
  await waitFor(/^Subtitles inside the video: English/)
  const files = saved().filter((name) => !before.includes(name))
  check(files.length === 1 && files[0].endsWith('.mkv'), `Saved: ${files.join(', ')}`)
})

test('stops a download, keeps its files and goes on from them after a restart', async () => {
  const before = saved().length
  await showClip()
  await control('slow=1')
  await pressDownload()
  await waitFor(/^[1-9]\d?%$/, 60)
  await touchBelow('Cancel download')
  picture('stop-question')
  await touch('Stop and keep files')
  await restart()
  await touchBelow(/^Continue: Local: clip/)
  await waitFor('Saved and checked', 90)
  check(saved().length === before + 1, 'The video was not saved')
})

test('lists several pasted links and leaves out the wrong one', async () => {
  await restart('?clipboard')
  await touch('Paste link')
  await waitFor('2 videos for the queue')
  await waitFor('https://example.com/video')
  picture('several-links')
  await touch('Add 2 videos to queue')
})

test('saves the queue one after the other, also when one video fails', async () => {
  const before = saved().length
  await touch(/^Queue \(2\)$/)
  await touch('Start queue')
  // The clip has another number than the first link, so that one counts as not available.
  await waitFor(/not saved: /, 90)
  await waitFor(/saved and checked/, 90)
  picture('queue-after')
  check(saved().length === before + 1, 'The second video was not saved')
  check(!isWorking(), 'The service is still there after the queue')
})

test('adds a video to the queue, changes the order and removes one', async () => {
  for (const quality of [/^Audio only/, /^Plays anywhere/]) {
    await showClip()
    await touch(quality)
    await touch('Add to queue')
    await waitFor(/^Added to the queue: /)
  }
  await touch(/^Queue \(2\)$/)
  await waitFor(/^Audio only.*next$/)
  await touchBelow(/^Move down: /)
  await waitFor(/^Plays anywhere.*next$/)
  for (let left = 2; left > 0; left--) {
    // Rows of finished videos have the same button.
    await touchBelow(/^Move up: /)
    await touch(/^Remove: /)
  }
})

test('refuses a playlist, another site and a video that does not fit', async () => {
  share('https://www.youtube.com/playlist?list=PLrAXtmErZgOeiKm4sgNOknGvNjby9efdf')
  await waitFor(/playlist/i, 20)
  picture('playlist')
  share('https://example.com/video')
  await waitFor(/YouTube/, 20)
  await restart('?huge')
  await showClip()
  await pressDownload()
  await waitFor(/^This download needs about .* of free space, but only .* is free/, 30)
  picture('too-big')
})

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

test('says that the phone is full, and goes on when there is room', async () => {
  const filler = '/data/local/tmp/grabmux-filler'
  const before = saved().length
  await showClip()
  // Most of the room goes first and at once, because the slow clip also comes to its end.
  const free = Number(/\s(\d+)\s+\d+%/.exec(shell('df -k /data'))?.[1])
  shell(`fallocate -l ${(free - 1_000_000) * 1024} ${filler}0`)
  await control('slow=1')
  await pressDownload()
  await waitFor(/^\d+%$/, 60)
  // Leaves nothing. The error at its end is expected.
  shell(
    `dd if=/dev/zero of=${filler} bs=1048576 2>/dev/null; dd if=/dev/zero of=${filler}2 bs=512 2>/dev/null; true`,
  )
  try {
    await waitFor('The phone is full', 120)
    picture('phone-is-full')
  } finally {
    shell(`rm -f ${filler} ${filler}0 ${filler}2`)
  }
  await control('')
  await touch('Continue download')
  await waitFor('Saved and checked', 120)
  check(saved().length === before + 1, 'The video was not saved')
})

test('downloads also when the person refuses notifications, and says so in Settings', async () => {
  if (api < 33) return 'This Android has no such question'
  shell(`pm clear ${APP}`)
  await restart()
  await touch('I understand')
  const before = saved().length
  await showClip()
  await pressDownload()
  await touch(/^Don.t allow$/, 20)
  await waitFor('Saved and checked', 90)
  check(saved().length === before + 1, 'The video was not saved')
  await touch('Settings')
  await touchBelow("Open Android's settings")
  await sleep(1500)
  shell('input keyevent KEYCODE_BACK')
})

test('installs a new version over this one and keeps the history', async () => {
  const version = () => /versionName=(\S+)/.exec(shell(`dumpsys package ${APP}`))?.[1]
  shell(`appops set ${APP} REQUEST_INSTALL_PACKAGES allow`)
  await restart('?next')
  await touchBelow('Download new version')
  await touch('Install', 60)
  // The first time the person changes their mind.
  await touch(/^cancel$/i, 30)
  await waitFor(/^The new version was not installed/, 20)
  picture('update-declined')
  check(version() !== '99.0.0', 'It was installed after a no')
  await touch('Install', 20)
  await sleep(1500)
  picture('update-question')
  await touch(/^(update|install)$/i, 30)
  await until(() => version() === '99.0.0', 'the new version', 60)
  open()
  await touch(/^History$/, 60)
  await waitFor(/^Open file: Local: clip/, 20)
})

await runTests('functions')
