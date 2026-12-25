import type { DownloadEvent } from '@shared/api'
import engine from '../../modules/grabmux-engine'
import { startBackend } from '../../src/backend/start-backend'
import { runProgram } from '../../src/platform/run-program'
import { check, same, test, until } from './harness'
import { SERVER } from './local-video'

// The recorder itself is tested in desktop/tests/engine/live-streams.test.ts. Here it runs with the
// Python and the FFmpeg of the phone.
const PORT = 8798
const LOCAL = `http://127.0.0.1:${PORT}`
/** A stream that grows by one piece every second, and lists only the last five. */
const STREAM = `import http.server, re, time
pieces = re.findall(r'#EXTINF.*\\n.*', open('all.m3u8').read())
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

test('records a stream that is still running, until the user ends it', async () => {
  const { python, ffmpeg } = await engine.prepare(false)
  const folder = `${engine.folders().files}/live-test`
  await engine.makeFolder(folder)
  for (const name of ['h264.mp4', 'aac.m4a']) {
    await engine.download(`${SERVER}/${name}`, `${folder}/${name}`, 1e6)
  }
  const again = ['-stream_loop', '19', '-i']
  const cut = runProgram({
    file: ffmpeg,
    args: [
      ...['-v', 'error', '-nostdin', '-y', ...again, 'h264.mp4', ...again, 'aac.m4a', '-c', 'copy'],
      ...['-f', 'hls', '-hls_time', '3', '-hls_list_size', '0', 'all.m3u8'],
    ],
    cwd: folder,
  })
  same((await cut.finished).code, 0, 'Cutting the stream')
  await engine.writeText(`${folder}/info.json`, JSON.stringify(INFO), false)
  const server = runProgram({ file: python, args: ['-c', STREAM], cwd: folder })
  try {
    const { client } = await startBackend({
      version: '1.0.0',
      isRelease: false,
      databaseName: `live-${Date.now()}.db`,
      changePrograms: (programs) => {
        const { leadingArgs = [], ...ytDlp } = programs.ytDlp
        const args = [...leadingArgs, '--load-info-json', `${folder}/info.json`]
        return { ...programs, ytDlp: { ...ytDlp, leadingArgs: args } }
      },
    })
    const events: DownloadEvent[] = []
    client.onDownloadEvent((event) => void events.push(event))
    const read = await client.readDetails('https://www.youtube.com/live/localvid_01')
    check(read.status === 'ok' && read.video.isLive, JSON.stringify(read))
    const quality = { kind: 'compatible' } as const
    const reply = await client.startDownload({ videoId: 'localvid_01', quality })
    check(reply.ok, JSON.stringify(reply))
    const seconds = () => {
      const last = events.at(-1)
      if (last && last.type !== 'progress') throw new Error(JSON.stringify(last))
      return last?.progress.recorded?.seconds ?? 0
    }
    await until(() => seconds() >= 9, 'Nine recorded seconds', 60_000)
    await client.finishRecording({ jobId: reply.jobId })
    const event = events.at(-1)
    check(event?.type === 'finished', JSON.stringify(event))
    same(event.notes, [], 'What did not work')
    const [saved] = await client.getHistory()
    check((saved?.durationSeconds ?? 0) >= 9, JSON.stringify(saved))
  } finally {
    await server.stop()
  }
  await engine.remove(folder)
})
