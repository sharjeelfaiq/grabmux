import { bytesSoFar } from './progress'

const WATCHED_MS = 20_000
/** In bytes per second. A slow connection is faster, so the site must be holding the video back. */
const LEAST = 64 * 1024

/** Notices once when a download has become extremely slow. */
export class SlowWatch {
  private since: { id: string; at: number; bytes: number } | undefined
  private isTold = false

  /** Takes each line of yt-dlp. */
  isSlow(line: string, now = Date.now()): boolean {
    const stream = this.isTold ? undefined : bytesSoFar(line)
    if (!stream) return false
    const { since } = this
    if (since?.id === stream.id && now - since.at < WATCHED_MS) return false
    this.since = { ...stream, at: now }
    if (since?.id !== stream.id) return false
    this.isTold = (stream.bytes - since.bytes) / ((now - since.at) / 1000) < LEAST
    return this.isTold
  }
}
