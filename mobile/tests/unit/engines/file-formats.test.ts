import { copyFileSync, mkdtempSync, readdirSync, writeFileSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { FILE_FORMATS, NO_MEDIA } from '@shared/backend/engines/file-formats'
import { checkFile } from '@shared/backend/downloads/check-file'
import { classifyFailure } from '@shared/backend/downloads/classify-failure'
import engine from '../../../modules/grabmux-engine'
import { phone } from '../../native/engine'
import { hasYtDlp, withYtDlp } from '../../yt-dlp-code'

// Lists of other addresses that have the name of a video. The programs of the phone are the real ones.
const withEngine = phone.hasEngine && hasYtDlp ? describe : describe.skip
jest.setTimeout(30_000)

const MEDIA = join(__dirname, '../../device/media')
const folder = mkdtempSync(join(tmpdir(), 'grabmux-formats-'))
/** Each of them leads to this address, or to a file. */
const listsTo = (address: string): Record<string, string> => ({
  dash: `<?xml version="1.0"?>
<MPD xmlns="urn:mpeg:dash:schema:mpd:2011" profiles="urn:mpeg:dash:profile:isoff-on-demand:2011" type="static" mediaPresentationDuration="PT3S" minBufferTime="PT1S"><Period><AdaptationSet mimeType="video/mp4"><Representation id="1" bandwidth="1000" codecs="avc1.42c00d"><BaseURL>${address}</BaseURL></Representation></AdaptationSet></Period></MPD>`,
  hls: `#EXTM3U\n#EXT-X-TARGETDURATION:3\n#EXTINF:3,\n${address}\n#EXT-X-ENDLIST\n`,
  concat: `ffconcat version 1.0\nfile '${address}'\n`,
  sdp: 'v=0\no=- 0 0 IN IP4 127.0.0.1\ns=x\nc=IN IP4 127.0.0.1\nt=0 0\nm=video 5004 RTP/AVP 96\n',
})
const NAMES = ['a.mp4', 'a.webm', 'a.m4a', 'a.srt', 'a.jpg']

/** Downloads each file of a folder with yt-dlp, and tells which of them are still there. */
const DOWNLOAD = `
import functools, json, os, sys, threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
sys.path.insert(0, sys.argv[1])
exec(sys.argv[2], {})
from yt_dlp import YoutubeDL
from yt_dlp.utils import DownloadError
folder = sys.argv[3]
SimpleHTTPRequestHandler.log_message = lambda *args: None
server = ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(SimpleHTTPRequestHandler, directory=folder))
threading.Thread(target=server.serve_forever, daemon=True).start()
said = []

class Log:
    def debug(self, text):
        pass
    warning = debug
    def error(self, text):
        said.append(text)

ydl = YoutubeDL({'logger': Log(), 'proxy': '', 'noprogress': True})
kept = []
os.chdir(os.path.dirname(folder))
for name in sorted(os.listdir(folder)):
    info = {'url': f'http://127.0.0.1:{server.server_port}/{name}', 'ext': name.rpartition('.')[2], 'protocol': 'http'}
    try:
        ydl.dl('got-' + name, info, name.endswith(('.srt', '.vtt')))
    except DownloadError as error:
        said.append(str(error))
    if os.path.exists('got-' + name):
        kept.append(name)
print(json.dumps([kept, sorted(set(said))]))
`

withEngine('a file that has the name of a video and is a list', () => {
  let server: Server
  let base: string
  const asked: string[] = []
  beforeAll(async () => {
    server = createServer(({ url = '' }, answer) => {
      asked.push(url)
      answer.end()
    })
    await new Promise<void>((done) => server.listen(0, '127.0.0.1', done))
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  })
  afterAll(() => server.close())
  beforeEach(() => void (asked.length = 0))

  it('is opened neither by FFprobe nor by FFmpeg', async () => {
    const { ffprobe } = await engine.prepare(false)
    const expected = { video: true, audio: false, durationSeconds: null }
    const good = join(MEDIA, 'h264.mp4')
    expect(await checkFile(ffprobe, good, expected)).toBeUndefined()
    for (const address of [`${base}/kite`, good, '//127.0.0.1/share/kite.mp4']) {
      for (const [kind, text] of Object.entries(listsTo(address))) {
        const answers = NAMES.map((name) => {
          const file = join(folder, `${kind}-${name}`)
          writeFileSync(file, text)
          return checkFile(ffprobe, file, expected)
        })
        expect(await Promise.all(answers)).toEqual(NAMES.map(() => ({ kind: 'unreadable' })))
      }
    }
    expect(asked).toEqual([])
  })

  it('is deleted as soon as yt-dlp has downloaded it, and a real one stays', () => {
    const files = mkdtempSync(join(folder, 'web-'))
    const real = readdirSync(MEDIA).filter((name) => !/webp$/.test(name))
    for (const name of real) copyFileSync(join(MEDIA, name), join(files, name))
    writeFileSync(join(files, 'words.vtt'), '\ufeffWEBVTT\n\n00:00.000 --> 00:01.000\nv=0\n')
    for (const [kind, text] of Object.entries(listsTo('/etc/hosts'))) {
      for (const name of NAMES) writeFileSync(join(files, `${kind}-${name}`), text)
      // Something harmless can stand before it.
      writeFileSync(join(files, `${kind}-late.srt`), `\ufeff\n  ${text}`)
    }
    const [kept, said] = withYtDlp(DOWNLOAD, FILE_FORMATS, files) as [string[], string[]]
    expect(kept).toEqual([...real, 'words.vtt'].sort())
    expect(said.map(classifyFailure)).toEqual(said.map(() => 'no-video'))
    expect(said.join()).toContain(NO_MEDIA)
  })
})
