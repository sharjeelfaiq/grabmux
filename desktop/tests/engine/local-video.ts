import { execFileSync } from 'node:child_process'
import { createHash, randomUUID } from 'node:crypto'
import {
  copyFileSync,
  createReadStream,
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import engines from '../../engines.json' with { type: 'json' }
import type { Programs } from '@shared/backend/engines/programs'

const vendor = join(import.meta.dirname, '../../vendor')
export const ffmpeg = join(vendor, 'ffmpeg', 'ffmpeg.exe')
export const ffprobe = join(vendor, 'ffmpeg', 'ffprobe.exe')

const version = 'test'
/** The real ones that come with Grabmux. */
export const programs = {
  ytDlp: { path: join(vendor, 'yt-dlp', 'yt-dlp.exe'), version },
  js: { path: join(vendor, 'deno', 'deno.exe'), version },
  ffmpeg: { path: ffmpeg, version },
  ffprobe: { path: ffprobe, version },
} satisfies Programs

/** Makes a short clip or tone with the bundled FFmpeg. */
export function makeMedia(file: string, args: string[]): string {
  execFileSync(ffmpeg, ['-v', 'error', '-y', ...args, file])
  return file
}

/** Makes each clip once per PC, because many tests use the same ones. */
function cached(name: string, args: string[]): string {
  const folder = join(tmpdir(), 'grabmux-test-media')
  const key = createHash('sha256').update(JSON.stringify([engines.ffmpeg.version, args]))
  const file = join(folder, `${key.digest('hex').slice(0, 16)}-${name}`)
  if (existsSync(file)) return file
  mkdirSync(folder, { recursive: true })
  // Tests run side by side, so a clip appears under its name only when complete.
  const partial = join(folder, `${randomUUID()}-${name}`)
  makeMedia(partial, args)
  try {
    renameSync(partial, file)
  } catch (error) {
    // Another test was faster, and Windows does not replace a file that is being read.
    rmSync(partial, { force: true })
    if (!existsSync(file)) throw error
  }
  return file
}

export const VIDEO_INPUT = ['-f', 'lavfi', '-i', 'testsrc=size=320x180:rate=15:duration=3']
export const AUDIO_INPUT = ['-f', 'lavfi', '-i', 'sine=frequency=440:duration=3']

export interface LocalVideo {
  programs: Programs
  server: Server
  requests: string[]
  infoJson: string
  /** When true, the server sends the start of a file and then nothing. */
  stalls: boolean
  /** How many bytes arrive before the server stalls or the connection breaks. */
  sends: number
  /** How many of the next connections break after the first bytes. */
  drops: number
  /** What happens in the middle of the next answers with this file. */
  faults: Record<string, ('goes silent' | 'breaks off')[]>
}

/**
 * Starts a local web server with small streams and points the real yt-dlp at
 * them. YouTube is never contacted.
 */
export async function serveLocalVideo(
  dir: string,
  change: (info: Record<string, unknown>) => void = () => undefined,
): Promise<LocalVideo> {
  mkdirSync(dir, { recursive: true })
  const make = (name: string, args: string[]) => copyFileSync(cached(name, args), join(dir, name))
  make('h264.mp4', [...VIDEO_INPUT, '-c:v', 'libopenh264'])
  make('vp9.webm', [...VIDEO_INPUT, '-c:v', 'libvpx-vp9', '-deadline', 'realtime'])
  make('aac.m4a', [...AUDIO_INPUT, '-c:a', 'aac'])
  make('opus.webm', [...AUDIO_INPUT, '-c:a', 'libopus'])

  const requests: string[] = []
  const local = { stalls: false, sends: 2048, drops: 0, faults: {} as LocalVideo['faults'] }
  const server = createServer((request, response) => {
    const [name = ''] = (request.url ?? '').slice(1).split('?')
    requests.push(name)
    if (name === 'toomany.srt') {
      response.statusCode = 429
      return response.end()
    }
    const file = join(dir, name)
    if (!/^[a-z0-9.]+$/.test(name) || !existsSync(file)) {
      response.statusCode = 404
      return response.end()
    }
    const size = statSync(file).size
    const start = Number(/bytes=(\d+)-/.exec(request.headers.range ?? '')?.[1] ?? 0)
    if (start >= size) {
      return response.writeHead(416, { 'Content-Range': `bytes */${size}` }).end()
    }
    response.writeHead(request.headers.range ? 206 : 200, {
      'Content-Length': size - start,
      'Accept-Ranges': 'bytes',
      ...(request.headers.range && { 'Content-Range': `bytes ${start}-${size - 1}/${size}` }),
    })
    if (local.stalls) {
      return response.write(readFileSync(file).subarray(start, start + local.sends))
    }
    if (local.drops > 0) {
      local.drops--
      const part = readFileSync(file).subarray(start, start + local.sends)
      return response.write(part, () => setTimeout(() => response.destroy(), 50))
    }
    const fault = local.faults[name]?.shift()
    if (fault) {
      const half = readFileSync(file).subarray(start, (start + size) >> 1)
      return response.write(half, () => {
        if (fault === 'breaks off') setTimeout(() => response.destroy(), 50)
      })
    }
    createReadStream(file, { start }).pipe(response)
  })
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done))
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`

  const format = (format_id: string, file: string, codecs: { vcodec: string; acodec: string }) => ({
    format_id,
    url: `${base}/${file}`,
    ext: file.split('.')[1],
    protocol: 'http',
    ...codecs,
    ...(codecs.vcodec !== 'none' && { width: 320, height: 180, fps: 15 }),
  })
  const info: Record<string, unknown> = {
    _type: 'video',
    id: 'localvid_01',
    title: 'Local: clip',
    duration: 3,
    extractor: 'youtube',
    extractor_key: 'Youtube',
    // yt-dlp opens this address again if a stream fails, so it must stay local.
    webpage_url: `${base}/watch`,
    formats: [
      format('140', 'aac.m4a', { vcodec: 'none', acodec: 'mp4a.40.2' }),
      format('251', 'opus.webm', { vcodec: 'none', acodec: 'opus' }),
      format('134', 'h264.mp4', { vcodec: 'avc1.42c00c', acodec: 'none' }),
      format('243', 'vp9.webm', { vcodec: 'vp9', acodec: 'none' }),
    ],
  }
  change(info)
  const infoFile = join(dir, 'info.json')
  const infoJson = JSON.stringify(info)
  writeFileSync(infoFile, infoJson)

  return Object.assign(local, {
    server,
    requests,
    infoJson,
    programs: {
      ...programs,
      ytDlp: { ...programs.ytDlp, leadingArgs: ['--load-info-json', infoFile] },
    },
  })
}
