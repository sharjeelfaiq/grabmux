import { readFileSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { join } from 'node:path'
import { makeMedia } from './local-video'

/** How long one piece of a stream is. */
export const PIECE_SECONDS = 1
/** The media is this long. A stream that runs longer than that sends nothing new. */
const PIECES = 90
/** What the address of a stream still lists. */
const WINDOW = 8

export type Track = 'both' | 'picture' | 'sound' | 'fragments'

interface Stream {
  /** How many pieces there are when it is opened for the first time. */
  begins: number
  everyMs: number
  /** After so many pieces, the connection is gone for this time. */
  outage?: { after: number; ms: number }
  /** The stream ends after so many pieces. */
  endsAfter?: number
  /** So many pieces are still listed. More of them forgive a PC that is busy for some seconds. */
  listed?: number
}

export interface LocalStreams {
  server: Server
  /** The details of a new stream, as yt-dlp has them. */
  open: (name: string, tracks: Track[], how?: Partial<Stream>) => Record<string, unknown>
}

const PICTURE = [
  ...['-f', 'lavfi', '-i', `testsrc=size=320x180:rate=15:duration=${PIECES}`],
  ...['-c:v', 'libopenh264', '-g', '15'],
]
const SOUND = ['-f', 'lavfi', '-i', `sine=frequency=440:duration=${PIECES}`, '-c:a', 'aac']

/** A web server with streams that are still running. No site is contacted. */
export async function serveStreams(folder: string): Promise<LocalStreams> {
  const lists = new Map<Track, string[]>()
  const cut = (track: Track, ...args: string[]) => {
    const isFragments = track === 'fragments'
    makeMedia(join(folder, `${track}.m3u8`), [
      ...args,
      ...['-f', 'hls', '-hls_time', `${PIECE_SECONDS}`, '-hls_list_size', '0'],
      ...(isFragments
        ? ['-hls_segment_type', 'fmp4', '-hls_fmp4_init_filename', join(folder, 'first.mp4')]
        : []),
      ...['-hls_segment_filename', join(folder, `${track}-%d.${isFragments ? 'm4s' : 'ts'}`)],
    ])
    const text = readFileSync(join(folder, `${track}.m3u8`), 'utf8')
    lists.set(track, text.match(/#EXTINF.*\r?\n.*/g) ?? [])
  }
  cut('picture', ...PICTURE)
  cut('sound', ...SOUND)
  const both = ['picture', 'sound'].flatMap((name) => ['-i', join(folder, `${name}.m3u8`)])
  cut('both', ...both, '-c', 'copy')
  cut('fragments', ...both, '-c', 'copy', '-bsf:a', 'aac_adtstoasc')

  const streams = new Map<string, Stream & { openedAt?: number }>()
  const server = createServer((request, response) => {
    const [, name = '', file = ''] = (request.url ?? '').split('/')
    const stream = streams.get(name)
    if (!stream) return response.writeHead(404).end()
    stream.openedAt ??= Date.now()
    const { begins, everyMs, outage, endsAfter = Infinity, listed = WINDOW, openedAt } = stream
    const isGone = (now: number) =>
      outage !== undefined &&
      now > outage.after * everyMs &&
      now < outage.after * everyMs + outage.ms
    const now = Date.now() - openedAt
    if (isGone(now)) return request.socket.destroy()
    const [, track] = /^(\w+)\.live\.m3u8$/.exec(file) ?? []
    if (!track) return response.end(readFileSync(join(folder, file)))
    const count = begins + Math.floor(now / everyMs)
    const last = Math.min(count, endsAfter, PIECES)
    const first = Math.max(0, last - listed)
    response.end(
      [
        ...['#EXTM3U', '#EXT-X-VERSION:7', `#EXT-X-TARGETDURATION:${PIECE_SECONDS}`],
        `#EXT-X-MEDIA-SEQUENCE:${first}`,
        ...(track === 'fragments' ? ['#EXT-X-MAP:URI="first.mp4"'] : []),
        ...(lists.get(track as Track) ?? []).slice(first, last),
        ...(count >= endsAfter ? ['#EXT-X-ENDLIST'] : []),
      ].join('\n'),
    )
  })
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done))
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`

  return {
    server,
    open: (name, tracks, how) => {
      streams.set(name, { begins: 3, everyMs: 500, ...how })
      return {
        ...{ _type: 'video', id: 'localvid_01', title: 'A stream', duration: null },
        ...{
          is_live: true,
          live_status: 'is_live',
          extractor: 'youtube',
          extractor_key: 'Youtube',
        },
        webpage_url: `${base}/watch`,
        formats: tracks.map((track) => ({
          ...{ format_id: track, url: `${base}/${name}/${track}.live.m3u8`, ext: 'mp4' },
          ...{ protocol: 'm3u8_native', tbr: 500 },
          vcodec: track === 'sound' ? 'none' : 'avc1.42c00c',
          acodec: track === 'picture' ? 'none' : 'mp4a.40.2',
          ...(track !== 'sound' && { width: 320, height: 180, fps: 15 }),
        })),
      }
    },
  }
}
