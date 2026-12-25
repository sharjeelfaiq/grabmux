import type { DownloadEvent } from '@shared/api'
import { videoInfo } from '../video-info'
import { check, test, until } from './harness'
import { often, withOwnServer } from './own-server'

const PORT = 8797
const LOCAL = `http://127.0.0.1:${PORT}`
const TIMES = 100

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
    ...['-map', '0', '-c', 'copy', 'long.mp4', '-map', '1', '-c', 'copy', 'long.m4a'],
  ]
  const serve = ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1']
  const info = { ...usual, subtitles: {}, duration: 3 * TIMES, formats }
  await withOwnServer({ name: 'limit-test', make, serve, info }, async (client) => {
    const events: DownloadEvent[] = []
    client.onDownloadEvent((event) => void events.push(event))
    await client.setSettings({ speedLimit: 0.5 })
    const read = await client.readDetails('https://youtu.be/localvid_01')
    check(read.status === 'ok', JSON.stringify(read))
    const began = Date.now()
    const quality = { kind: 'compatible' } as const
    const reply = await client.startDownload({ videoId: 'localvid_01', quality })
    check(reply.ok, JSON.stringify(reply))
    await until(() => events.some(({ type }) => type !== 'progress'), 'The end', 90_000)
    const seconds = (Date.now() - began) / 1000
    const event = events.find(({ type }) => type !== 'progress')
    check(event?.type === 'finished', JSON.stringify(event))
    const least = (event.bytes / 1024 / 1024 / 0.5) * 0.8
    check(seconds > least, `${event.bytes} bytes took only ${seconds} seconds`)
    const isTold = events.some((one) => one.type === 'progress' && one.progress.speedLimit === 0.5)
    check(isTold, 'The app does not say that there is a limit')
    console.log(`DEVICE-INFO With 0.5 MB per second, ${event.bytes} bytes took ${seconds} seconds`)
  })
})
