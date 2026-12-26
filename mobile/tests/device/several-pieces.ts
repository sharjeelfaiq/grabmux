import { videoInfo } from '../video-info'
import { check, test } from './harness'
import { pieces, saveTimed, withOwnServer } from './own-server'

const PORT = 8796
const TIMES = 20
/** Thinks for a moment before each answer, like a server that is far away. */
const FAR_AWAY = `import http.server, time
names = [f'#EXTINF:3,\\np{i}.ts' for i in range(${TIMES})]
with open('all.m3u8', 'w') as list:
    list.write('\\n'.join(['#EXTM3U', '#EXT-X-TARGETDURATION:3', *names, '#EXT-X-ENDLIST']))
class Far(http.server.SimpleHTTPRequestHandler):
    def do_GET(self):
        time.sleep(0.5)
        super().do_GET()
http.server.ThreadingHTTPServer(('127.0.0.1', ${PORT}), Far).serve_forever()
`

// What happens when a site refuses this is tested in desktop/tests/engine/several-pieces.test.ts.
test('downloads several pieces at once, and is faster with it', async () => {
  const make = pieces(TIMES)
  const both = { vcodec: 'avc1.42c00c', acodec: 'mp4a.40.2', width: 320, height: 180 }
  const url = `http://127.0.0.1:${PORT}/all.m3u8`
  const formats = [{ format_id: 'a', url, ext: 'mp4', protocol: 'm3u8_native', ...both }]
  const usual = videoInfo(`http://127.0.0.1:${PORT}`)
  const info = { ...usual, subtitles: {}, duration: 3 * TIMES, formats }
  const serve = ['-c', FAR_AWAY]
  await withOwnServer({ name: 'pieces-test', make, serve, info }, async (client) => {
    const { seconds: several } = await saveTimed(client)
    await client.setSettings({ severalPieces: false })
    const { seconds: single } = await saveTimed(client)
    console.log(`DEVICE-INFO ${TIMES} pieces: ${several} s, one after the other ${single} s`)
    check(several < single - 3, `${several} seconds, and ${single} one after the other`)
  })
})
