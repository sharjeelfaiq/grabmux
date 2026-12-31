import { createReadStream } from 'node:fs'
import { stat } from 'node:fs/promises'
import { extname } from 'node:path'
import { Readable } from 'node:stream'
import { protocol } from 'electron'
import { WATCH_SCHEME } from '@shared/facts/watch/watch-address'
import { soundOnDevice } from '../platform/sounds'

/** What the history knows about a saved video. */
export interface SavedFiles {
  list: () => { id: number; file: string; files?: { file: string }[] | null | undefined }[]
}

const TYPES: Record<string, string> = {
  '.mp4': 'video/mp4',
  '.mov': 'video/mp4',
  '.mkv': 'video/webm',
  '.webm': 'video/webm',
  '.m4a': 'audio/mp4',
  '.mp3': 'audio/mpeg',
  '.opus': 'audio/ogg',
  '.ogg': 'audio/ogg',
  '.aac': 'audio/aac',
  '.flac': 'audio/flac',
  '.wav': 'audio/wav',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
}

const none = () => new Response(null, { status: 404 })

/** The part that a player asks for, or null if there is no such part. */
export function partOf(range: string | null, size: number): { start: number; end: number } | null {
  if (range === null) return { start: 0, end: size - 1 }
  const [, from, to] = /^bytes=(\d*)-(\d*)$/.exec(range) ?? []
  if (!from && !to) return null
  const start = from ? Number(from) : Math.max(size - Number(to), 0)
  const end = from && to ? Math.min(Number(to), size - 1) : size - 1
  return start <= end ? { start, end } : null
}

/**
 * Gives the page the videos, the sound and the photos of the history and the notification sounds of Windows, and
 * nothing else on this PC. The address names an entry and one of its files by number, or such a sound, never a path.
 */
export function savedFileAnswer(saved: SavedFiles) {
  const savedFile = (pathname: string) => {
    const [, id, index] = /^\/(\d+)\/(\d+)$/.exec(pathname) ?? []
    const item = saved.list().find((one) => one.id === Number(id))
    return (item?.files ?? (item ? [item] : []))[Number(index)]?.file
  }
  return async ({ url, headers }: Pick<Request, 'url' | 'headers'>): Promise<Response> => {
    const { host, pathname } = new URL(url)
    const file = host === 'windows' ? await windowsSound(pathname) : savedFile(pathname)
    const type = file && TYPES[extname(file).toLowerCase()]
    if (!type) return none()
    const size = await stat(file).then(
      (found) => (found.isFile() ? found.size : 0),
      () => 0,
    )
    if (size === 0) return none()
    const range = headers.get('range')
    const part = partOf(range, size)
    if (!part) {
      return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${size}` } })
    }
    const stream = createReadStream(file, part)
    return new Response(Readable.toWeb(stream) as ReadableStream, {
      status: range === null ? 200 : 206,
      headers: {
        'Content-Type': type,
        'Accept-Ranges': 'bytes',
        'Content-Length': `${part.end - part.start + 1}`,
        ...(range !== null && { 'Content-Range': `bytes ${part.start}-${part.end}/${size}` }),
      },
    })
  }
}

async function windowsSound(pathname: string): Promise<string | null> {
  try {
    return await soundOnDevice(decodeURIComponent(pathname.slice(1)))
  } catch {
    return null
  }
}

export const serveSavedFiles = (saved: SavedFiles): void =>
  protocol.handle(WATCH_SCHEME, savedFileAnswer(saved))
