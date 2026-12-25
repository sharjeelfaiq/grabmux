import engine from '../../modules/grabmux-engine'
import { runProgram } from '../../src/platform/run-program'
import { check, same, test, until } from './harness'
import { SERVER } from './local-video'

const QUIET = ['-v', 'error', '-nostdin', '-y']
const PORT = 8799
const LOCAL = `http://127.0.0.1:${PORT}`
/** A small file of this repository, because only a real server has a certificate that counts. */
const HTTPS =
  'https://raw.githubusercontent.com/sharjeelfaiq/grabmux/1339277e7cca557cbb4170419c2e34e4627a50b3/mobile/tests/device/media/aac.m4a'

const KEY = '000102030405060708090a0b0c0d0e0f'
const IV = '00000000000000000000000000000001'
const HLS = `#EXTM3U
#EXT-X-VERSION:3
#EXT-X-TARGETDURATION:5
#EXT-X-MEDIA-SEQUENCE:0
#EXT-X-KEY:METHOD=AES-128,URI="key.bin",IV=0x${IV}
#EXTINF:3,
secret.ts
#EXT-X-ENDLIST
`
const part = (type: string, codec: string, file: string) =>
  `<AdaptationSet mimeType="${type}/mp4"><Representation id="${type}" bandwidth="90000" codecs="${codec}"><BaseURL>${file}</BaseURL></Representation></AdaptationSet>`
const DASH = `<?xml version="1.0"?>
<MPD xmlns="urn:mpeg:dash:schema:mpd:2011" type="static" mediaPresentationDuration="PT3S" minBufferTime="PT1S" profiles="urn:mpeg:dash:profile:isoff-on-demand:2011"><Period>${part('video', 'avc1.4d401e', 'h264.mp4')}${part('audio', 'mp4a.40.2', 'aac.m4a')}</Period></MPD>
`

async function run(file: string, args: string[], cwd: string) {
  const lines: string[] = []
  const program = runProgram({ file, args, cwd, onLine: (line) => lines.push(line) })
  return { code: (await program.finished).code, text: lines.join('\n') }
}

/** The kinds of streams in a file, and how long it is. */
async function look(file: string, cwd: string) {
  const { ffprobe } = await engine.prepare(false)
  const show = ['-v', 'error', '-show_entries', 'stream=codec_name:format=duration']
  const { code, text } = await run(ffprobe, [...show, '-of', 'json', file], cwd)
  check(code === 0, text)
  const { streams, format } = JSON.parse(text) as {
    streams: { codec_name: string }[]
    format: { duration: string }
  }
  return { codecs: streams.map((stream) => stream.codec_name), seconds: Number(format.duration) }
}

async function folderWith(name: string, files: string[]): Promise<string> {
  const folder = `${engine.folders().work}/${name}`
  await engine.makeFolder(folder)
  for (const file of files) await engine.download(`${SERVER}/${file}`, `${folder}/${file}`, 1e6)
  return folder
}

test('reads HTTP, encrypted HLS and DASH streams with FFmpeg', async () => {
  const { python, ffmpeg } = await engine.prepare(false)
  const folder = await folderWith('streams', ['h264.mp4', 'aac.m4a'])
  await engine.writeText(`${folder}/hls.m3u8`, HLS, false)
  await engine.writeText(`${folder}/dash.mpd`, DASH, false)
  const key = 'open("key.bin", "wb").write(bytes(range(16)))'
  same((await run(python, ['-c', key], folder)).code, 0, 'The key')
  const join = ['-i', 'h264.mp4', '-i', 'aac.m4a', '-map', '0', '-map', '1', '-c', 'copy']
  const secret = ['-f', 'mpegts', '-encryption_key', KEY, '-encryption_iv', IV, 'crypto:secret.ts']
  const made = await run(ffmpeg, [...QUIET, ...join, ...secret], folder)
  check(made.code === 0, made.text)

  const site = ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1']
  const server = runProgram({ file: python, args: site, cwd: folder })
  try {
    const isUp = () =>
      fetch(`${LOCAL}/key.bin`).then(
        (answer) => answer.ok,
        () => false,
      )
    await until(isUp, 'The start of the server')
    for (const [address, codecs] of [
      ['h264.mp4', ['h264']],
      ['hls.m3u8', ['h264', 'aac']],
      ['dash.mpd', ['h264', 'aac']],
    ] as const) {
      const only = ['-ss', '1', '-i', `${LOCAL}/${address}`, '-t', '1', '-c', 'copy', 'part.mkv']
      const saved = await run(ffmpeg, [...QUIET, ...only], folder)
      check(saved.code === 0, `${address}: ${saved.text}`)
      same((await look('part.mkv', folder)).codecs, codecs, address)
    }
    for (const kind of ['mpegts', 'flv']) {
      const live = ['-i', `${LOCAL}/hls.m3u8`, '-c', 'copy', '-f', kind, `live.${kind}`]
      const saved = await run(ffmpeg, [...QUIET, ...live], folder)
      check(saved.code === 0, `${kind}: ${saved.text}`)
      same((await look(`live.${kind}`, folder)).codecs, ['h264', 'aac'], kind)
    }
  } finally {
    await server.stop()
  }
  await engine.remove(folder)
})

test('reads HTTPS only from a server whose certificate the phone trusts', async () => {
  const { python, ffprobe } = await engine.prepare(false)
  await engine.makeFolder(engine.folders().work)
  same((await look(HTTPS, engine.folders().work)).codecs, ['aac'], 'The file on GitHub')
  // One authority that has nothing to do with GitHub.
  const other = `${engine.folders().work}/other.pem`
  const code = `import re, ssl, sys
trust = ssl.create_default_context()
pairs = zip(trust.get_ca_certs(), trust.get_ca_certs(True))
der = next(d for c, d in pairs if not re.search("USERTrust|Sectigo|COMODO|DigiCert|ISRG", str(c)))
open(sys.argv[1], "w").write(ssl.DER_cert_to_PEM_cert(der))`
  const made = await run(python, ['-c', code, other], engine.folders().work)
  check(made.code === 0, made.text)
  const args = ['-v', 'error', '-ca_file', other, HTTPS]
  const answer = await run(ffprobe, args, engine.folders().work)
  check(answer.code !== 0 && /certificate verify failed/.test(answer.text), answer.text)
  await engine.remove(other)
})

/**
 * Without async, FFmpeg first sends the encoder an empty picture and then empties it. That loses
 * every picture on some phones and never ends on others.
 */
const ENCODER = ['-c:v', 'h264_mediacodec', '-ndk_async', '1', '-pix_fmt', 'nv12', '-b:v', '1M']

test('cuts a video exactly with the encoder and decoder of Android', async () => {
  const { ffmpeg } = await engine.prepare(false)
  const folder = await folderWith('exact-cut', ['h264.mp4', 'vp9.webm', 'av1.mp4', 'aac.m4a'])
  const problems: string[] = []
  const cut = async (name: string, file: string, encoder: string[], target = 'cut.mp4') => {
    const decoder = file === 'av1.mp4' ? ['-c:v', 'av1_mediacodec'] : []
    const input = [...decoder, '-ss', '0.4', '-i', file, '-ss', '0.4', '-i', 'aac.m4a']
    const output = ['-map', '0:v', '-map', '1:a', '-t', '0.8', ...encoder, '-c:a', 'aac', target]
    const start = Date.now()
    const lines: string[] = []
    const args = ['-v', 'verbose', '-nostdin', '-y', ...input, ...output]
    const onLine = (line: string) => lines.push(line)
    const program = runProgram({ file: ffmpeg, args, cwd: folder, timeLimitMs: 15_000, onLine })
    const { code, reason } = await program.finished
    const found = code === 0 ? await look(target, folder) : { codecs: [], seconds: 0 }
    const isRight = found.codecs.join() === 'h264,aac' && Math.abs(found.seconds - 0.8) < 0.15
    const facts = `${name} ${file}: ${reason} ${code} ${found.codecs.join()} ${found.seconds} s`
    console.log(`DEVICE-INFO cut ${facts}, ${Date.now() - start} ms`)
    if (!isRight) for (const line of lines.slice(-25)) console.log(`DEVICE-INFO   ${line}`)
    return isRight ? undefined : facts
  }
  for (const file of ['h264.mp4', 'vp9.webm', 'av1.mp4']) {
    const problem = await cut('async', file, ENCODER)
    if (problem) problems.push(problem)
  }
  // DIAGNOSIS, to be removed again.
  const plain = ['-c:v', 'h264_mediacodec', '-pix_fmt', 'nv12', '-b:v', '1M']
  await cut('no-header', 'h264.mp4', [...plain, '-flags:v', '-global_header'])
  await cut('mpegts', 'h264.mp4', plain, 'cut.ts')
  await cut('plain', 'h264.mp4', plain)
  check(problems.length === 0, problems.join('\n'))
  await engine.remove(folder)
})
