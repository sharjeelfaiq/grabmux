import type { DownloadEvent } from '@shared/api'
import { check, same, test, until } from './harness'
import { pieces, withOwnServer } from './own-server'

// The recorder itself is tested in desktop/tests/engine/live-streams.test.ts. Here it runs with the
// Python and the FFmpeg of the phone.
const PORT = 8798
const LOCAL = `http://127.0.0.1:${PORT}`
/** A stream that grows by one piece every second, and lists only the last five. */
const STREAM = `import http.server, time
pieces = [f'#EXTINF:3,\\np{i}.ts' for i in range(20)]
began = time.time()
class Live(http.server.SimpleHTTPRequestHandler):
    def do_GET(self):
        if self.path != '/live.m3u8':
            return super().do_GET()
        count = min(len(pieces), 2 + int(time.time() - began))
        first = max(0, count - 5)
        head = ['#EXTM3U', '#EXT-X-TARGETDURATION:3', f'#EXT-X-MEDIA-SEQUENCE:{first}']
        body = '\\n'.join([*head, *pieces[first:count]]).encode()
        self.send_response(200)
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)
http.server.ThreadingHTTPServer(('127.0.0.1', ${PORT}), Live).serve_forever()
`
const INFO = {
  ...{ _type: 'video', id: 'localvid_01', title: 'A stream', extractor: 'youtube' },
  ...{ extractor_key: 'Youtube', webpage_url: `${LOCAL}/watch`, is_live: true },
  live_status: 'is_live',
  formats: [
    {
      ...{ format_id: '95', url: `${LOCAL}/live.m3u8`, ext: 'mp4', protocol: 'm3u8_native' },
      ...{ vcodec: 'avc1.42c00c', acodec: 'mp4a.40.2', width: 320, height: 180, tbr: 300 },
    },
  ],
}

test('records a stream that Grabmux waited for, until the user ends it', async () => {
  await withOwnServer(
    { name: 'live-test', make: pieces(20), serve: ['-c', STREAM], info: INFO },
    async (client) => {
      const events: DownloadEvent[] = []
      client.onDownloadEvent((event) => void events.push(event))
      const read = await client.readDetails('https://www.youtube.com/live/localvid_01')
      check(read.status === 'ok' && read.video.isLive, JSON.stringify(read))
      // Grabmux begins by itself, as if it had waited for this stream.
      await client.setSettings({ defaultQuality: { kind: 'compatible' } })
      const facts = { videoId: 'localvid_01', title: 'A stream', startsAt: Date.now() }
      same(await client.waitForPlanned({ ...facts, isPremiere: false }), null, 'A problem')
      const jobId = async () => (await client.getQueue()).recording?.jobId
      let job: string | undefined
      await until(async () => (job = await jobId()) !== undefined, 'The start', 60_000)
      const seconds = () => {
        const last = events.at(-1)
        if (last && last.type !== 'progress') throw new Error(JSON.stringify(last))
        return last?.progress.recorded?.seconds ?? 0
      }
      await until(() => seconds() >= 9, 'Nine recorded seconds', 60_000)
      await client.finishRecording({ jobId: job! })
      const event = events.at(-1)
      check(event?.type === 'finished', JSON.stringify(event))
      same(event.notes, [], 'What did not work')
      const [saved] = await client.getHistory()
      check((saved?.durationSeconds ?? 0) >= 9, JSON.stringify(saved))
    },
  )
})
