import { sizeSoFar } from './progress'

/** The site has other bytes at the same address than a moment ago. classify-failure.ts knows it. */
export const CHANGED = 'ERROR: The site changed this file while it was being downloaded'

/** Notices what a site says about the size of its files while they arrive. */
export class StreamSizes {
  private readonly said = new Map<string, number>()
  /** After a break, the site went on with a file of another size. What has arrived does not belong together. */
  hasChanged = false
  /** The site never said how large a file is, so nobody has noticed whether its end is missing. */
  isUnsaid = false

  /** Takes each line of yt-dlp. */
  read(line: string): void {
    const size = sizeSoFar(line)
    if (!size) return
    const { id, total, isInPieces } = size
    // Of a stream in pieces, only an estimate is known, and it changes all the time.
    if (isInPieces) return
    if (total === null) return void (this.isUnsaid = true)
    const before = this.said.get(id)
    this.said.set(id, total)
    if (before !== undefined && before !== total) this.hasChanged = true
  }
}
