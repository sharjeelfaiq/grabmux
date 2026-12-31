import { createReadStream, readFileSync, statSync } from 'node:fs'
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import type { AddressInfo } from 'node:net'
import { join } from 'node:path'
import { parseDetails, type ReadVideo } from '@shared/backend/video/parse-details'
import { SITE_IDS, type Site } from '../../../shared/src/facts/sites/sites'
import { sample } from '../unit/samples'
import type { Answer, SiteFault, StatedVideo } from './site-faults'
import { SECONDS } from './stand-in-media'

/** One of the 955 sites of the list, for all of them. They go the same way. */
export const UNTESTED: Site = 'films.example'
export const STAND_INS: readonly Site[] = [...SITE_IDS, UNTESTED]

/** What yt-dlp says about a normal video of this site. desktop/tests/samples/README.md says where it is from. */
function sampleOf(site: Site): string {
  if (site === 'youtube') return sample('4k.json')
  const text = sample(site === UNTESTED ? 'untested.json' : `${site}.json`)
  const { one, recording } = JSON.parse(text) as { one?: object; recording?: object }
  const video = one ?? recording
  return video ? JSON.stringify(video) : text
}

type Format = Record<string, unknown>
const has = (value: unknown) => typeof value === 'string' && value !== 'none'

/** The file that comes closest to what the site says about a format. Null if there is none like it. */
function fileFor({ ext, protocol, vcodec, acodec }: Format): string | null {
  const isSound = vcodec === 'none'
  if (protocol === 'm3u8_native') {
    return `pieces-${isSound ? 'sound' : acodec === 'none' ? 'picture' : 'both'}.m3u8`
  }
  // Pictures for the line of the player, and pieces with a list of a kind of their own.
  if (protocol === 'mhtml' || protocol === 'http_dash_segments') return null
  if (isSound) return `sound.${String(ext)}`
  if (acodec === 'none') return ext === 'webm' ? 'picture.webm' : 'picture.mp4'
  return has(ext) ? 'both.mp4' : null
}

const BESIDE = ['thumbnails', 'thumbnail', 'subtitles', 'automatic_captions']
/** Only the server below knows this name. */
const FILES = 'http://files.example'
const CHUNK = 4096
/** So many parts of a slow file, one after the other. */
const SLOW_PARTS = 8

export interface MadeUpSites {
  /** The server plays the internet, so every request has to go through it. */
  proxy: string
  /** Reads the video of a site as Grabmux does, with this fault in what the site states. */
  read: (site: Site, fault: SiteFault, run: string) => ReadVideo
  /** The files that were asked for in this run, in order. */
  asked: (run: string) => string[]
  close: () => void
}

/** A server that plays the files of every site. Each run has addresses of its own, so many can go side by side. */
export async function serveSites(media: string, other: string): Promise<MadeUpSites> {
  const runs = new Map<string, { fault: SiteFault; asked: string[] }>()

  const server = createServer((request, response) => {
    const [, run = '', , name = ''] = new URL(request.url!, 'http://here').pathname.split('/')
    const known = runs.get(run)
    if (!known || !name) return void response.writeHead(404).end()
    const { fault, asked } = known
    const time = asked.filter((one) => one === name).length
    asked.push(name)
    // The list of the pieces arrives, so that something is there to break.
    const isList = name.endsWith('.m3u8')
    const answer = isList ? 'right' : (fault.answers?.(time) ?? 'right')
    send(join(/another/.test(String(answer)) ? other : media, name), answer, request, response)
  })
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done))

  return {
    proxy: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
    read: (site, fault, run) => {
      runs.set(run, { fault, asked: [] })
      const info = JSON.parse(sampleOf(site)) as StatedVideo & Format
      if (info.duration) info.duration = SECONDS
      info.formats = info.formats.filter(fileFor)
      for (const format of info.formats) {
        const { size } = statSync(join(media, fileFor(format)!))
        for (const key of ['filesize', 'filesize_approx']) if (format[key]) format[key] = size
      }
      // What is beside the video has tests of its own.
      for (const key of BESIDE) delete info[key]
      fault.states?.(info)
      const name = site === UNTESTED ? `other:${UNTESTED}/kites/red` : ''
      const result = parseDetails(JSON.stringify(info), site, name)
      if (result.status !== 'ok') throw new Error(`${site}: ${JSON.stringify(result)}`)
      // From here on every address is one of this server.
      const sent = JSON.parse(result.infoJson) as StatedVideo & Format
      for (const format of sent.formats) {
        const file = fileFor(format)!
        const id = encodeURIComponent(String(format['format_id']))
        format['url'] = `${FILES}/${run}/${id}/${file}`
        if (!file.endsWith('.m3u8')) format['protocol'] = 'http'
        for (const key of ['http_headers', 'manifest_url', 'cookies']) delete format[key]
      }
      // yt-dlp opens the page of the video again when a file does not come.
      sent['webpage_url'] = sent['original_url'] = `${FILES}/${run}/page`
      return { ...result, infoJson: JSON.stringify(sent) }
    },
    asked: (run) => runs.get(run)?.asked ?? [],
    close: () => {
      server.closeAllConnections()
      server.close()
    },
  }
}

function send(file: string, answer: Answer, request: IncomingMessage, response: ServerResponse) {
  if (typeof answer === 'number') return void response.writeHead(answer).end()
  if (answer === 'web page') {
    const page = '<!doctype html><title>Please try again later</title>'
    return void response.writeHead(200, { 'Content-Type': 'text/html' }).end(page)
  }
  const { size } = statSync(file)
  // A server that does not count its bytes does not know where the rest begins either.
  const isUnsaid = answer === 'ends early'
  const knowsRest = !isUnsaid && answer !== 'begins again'
  const wanted = knowsRest ? request.headers.range : undefined
  const start = Number(/bytes=(\d+)-/.exec(wanted ?? '')?.[1] ?? 0)
  if (start >= size) {
    return void response.writeHead(416, { 'Content-Range': `bytes */${size}` }).end()
  }
  if (isUnsaid) response.shouldKeepAlive = false
  response.writeHead(wanted ? 206 : 200, {
    'Accept-Ranges': knowsRest ? 'bytes' : 'none',
    ...(!isUnsaid && { 'Content-Length': size - start }),
    ...(wanted && { 'Content-Range': `bytes ${start}-${size - 1}/${size}` }),
  })
  const half = () => readFileSync(file).subarray(start, (start + size) >> 1)
  switch (answer) {
    case 'goes silent':
      return void response.write(half())
    case 'breaks off':
    case 'half of another video':
      return void response.write(half(), () => setTimeout(() => response.destroy(), 20))
    case 'ends early':
      return void response.end(half())
    case 'slow': {
      const data = readFileSync(file).subarray(start)
      const part = Math.max(CHUNK, Math.ceil(data.length / SLOW_PARTS))
      const next = (at: number) => {
        if (at >= data.length) return void response.end()
        response.write(data.subarray(at, at + part), () => setTimeout(() => next(at + part), 100))
      }
      return next(0)
    }
    default:
      createReadStream(file, { start }).pipe(response)
  }
}
