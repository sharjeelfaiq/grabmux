import { videoInfo } from '../video-info'
import { check, test } from './harness'
import { often, saveTimed, withOwnServer } from './own-server'

const PORT = 8797
const LOCAL = `http://127.0.0.1:${PORT}`
const TIMES = 100
const LENGTH = `${3 * TIMES}`

// Changes while a download runs are tested in desktop/tests/engine/speed-limit.test.ts.
test('downloads no faster than the user wants', async () => {
  const usual = videoInfo(LOCAL)
  const formats = usual.formats
    .filter(({ url }) => /h264|aac/.test(url))
    .map((format) => ({
      ...format,
      filesize: undefined,
      url: format.url.replace(/h264|aac/, 'long'),
    }))
  const make = [
    ...often(TIMES),
    // The sound of the clip is a little longer than its picture, and a hundred times that is too much.
    ...['-map', '0', '-c', 'copy', '-t', LENGTH, 'long.mp4'],
    ...['-map', '1', '-c', 'copy', '-t', LENGTH, 'long.m4a'],
  ]
  const serve = ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1']
  const info = { ...usual, subtitles: {}, duration: 3 * TIMES, formats }
  await withOwnServer({ name: 'limit-test', make, serve, info }, async (client) => {
    await client.setSettings({ speedLimit: 0.5 })
    const { bytes, seconds, events } = await saveTimed(client)
    const least = (bytes / 1024 / 1024 / 0.5) * 0.8
    check(seconds > least, `${bytes} bytes took only ${seconds} seconds`)
    const isTold = events.some((one) => one.type === 'progress' && one.progress.speedLimit === 0.5)
    check(isTold, 'The app does not say that there is a limit')
    console.log(`DEVICE-INFO With 0.5 MB per second, ${bytes} bytes took ${seconds} seconds`)
  })
})
