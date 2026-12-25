import { mkdtempSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { DownloadEvent, GrabmuxApi } from '@shared/api'
import { videoInfo } from '../video-info'
import type { Programs } from '@shared/backend/engines/programs'

const MEDIA = join(__dirname, '../device/media')

export interface LocalVideo {
  server: Server
  requests: string[]
  /** When true, the server sends the start of a file and then nothing. */
  stalls: boolean
  /** What yt-dlp would answer about it. */
  infoFile: string
  /** Makes the real yt-dlp read this video instead of one on YouTube. */
  changePrograms: (programs: Programs) => Programs
}

/** A small web server with the streams of a clip of three seconds. YouTube is never contacted. */
export async function serveVideo(makeInfo: (base: string) => object = videoInfo) {
  const local: Pick<LocalVideo, 'requests' | 'stalls'> = { requests: [], stalls: false }
  const server = createServer((request, response) => {
    const name = (request.url ?? '').slice(1)
    local.requests.push(name)
    if (!/^[a-z0-9]+\.[a-z0-9]+$/.test(name)) return void response.writeHead(404).end()
    const file = join(MEDIA, name)
    const size = statSync(file).size
    const start = Number(/bytes=(\d+)-/.exec(request.headers.range ?? '')?.[1] ?? 0)
    if (start >= size) {
      return void response.writeHead(416, { 'Content-Range': `bytes */${size}` }).end()
    }
    response.writeHead(request.headers.range ? 206 : 200, {
      'Content-Length': size - start,
      'Accept-Ranges': 'bytes',
      ...(request.headers.range && { 'Content-Range': `bytes ${start}-${size - 1}/${size}` }),
    })
    const body = readFileSync(file).subarray(start)
    if (local.stalls) response.write(body.subarray(0, 4096))
    else response.end(body)
  })
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done))
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  const file = join(mkdtempSync(join(tmpdir(), 'grabmux-video-')), 'info.json')
  const info = makeInfo(base)
  writeFileSync(file, JSON.stringify(info))
  return Object.assign(local, {
    server,
    infoFile: file,
    changePrograms: withInfo(file, '_type' in info && info._type === 'playlist'),
  }) as LocalVideo
}

/** Without the first option, yt-dlp takes the videos out of a saved post. */
const withInfo =
  (file: string, isPost: boolean) =>
  (programs: Programs): Programs => {
    const { leadingArgs = [], ...ytDlp } = programs.ytDlp
    return {
      ...programs,
      ytDlp: {
        ...ytDlp,
        leadingArgs: [
          ...leadingArgs,
          ...(isPost ? ['--no-clean-info-json'] : []),
          ...['--load-info-json', file],
        ],
      },
    }
  }

/** Waits for the end of a download. */
export const ended = (client: GrabmuxApi) =>
  new Promise<Exclude<DownloadEvent, { type: 'progress' }>>((done) => {
    const stop = client.onDownloadEvent((event) => {
      if (event.type === 'progress') return
      stop()
      done(event)
    })
  })

export async function until(isReady: () => unknown, ms = 10_000): Promise<void> {
  const end = Date.now() + ms
  while (!(await isReady())) {
    if (Date.now() > end) throw new Error('It did not happen in time')
    await new Promise((done) => setTimeout(done, 20))
  }
}
