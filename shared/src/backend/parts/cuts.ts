import type { Chapter } from '@shared/backend/files/chapters'
import type { DownloadRequest } from '@shared/backend/downloads/download-video'

/** A piece of a video, in seconds from its beginning. */
export interface Cut {
  from: number
  to: number
}

const WHOLE: readonly Cut[] = [{ from: 0, to: Infinity }]

/** Where this piece of the video stands in a file that has only these pieces, one after the other. */
export function inFile(cuts: readonly Cut[], { from, to }: Cut): Cut[] {
  let at = 0
  return cuts.flatMap((cut) => {
    const shift = at - cut.from
    at += cut.to - cut.from
    const [first, last] = [Math.max(from, cut.from), Math.min(to, cut.to)]
    return last > first ? [{ from: first + shift, to: last + shift }] : []
  })
}

/** The other way round: which pieces of the video this piece of the file has. */
export function inVideo(cuts: readonly Cut[], { from, to }: Cut): Cut[] {
  let at = 0
  return cuts.flatMap((cut) => {
    const [start, shift] = [at, cut.from - at]
    at += cut.to - cut.from
    const [first, last] = [Math.max(from, start), Math.min(to, at)]
    return last > first ? [{ from: first + shift, to: last + shift }] : []
  })
}

/** The chapters in such a file, counted from its beginning. */
export function chaptersIn<T extends Chapter>(chapters: readonly T[], cuts: readonly Cut[]): T[] {
  return chapters.flatMap((chapter) => {
    const found = inFile(cuts, { from: chapter.startSeconds, to: chapter.endSeconds })
    const [startSeconds, endSeconds] = [found[0]?.from ?? 0, found.at(-1)?.to ?? 0]
    // A rest of the chapter before is only there because of the full picture.
    return endSeconds - startSeconds < 1 ? [] : [{ ...chapter, startSeconds, endSeconds }]
  })
}

/** From here on, the download is about a file that has only these pieces of the one before. */
export function withCuts(request: DownloadRequest, cuts: readonly Cut[]): DownloadRequest {
  const { video, chapters = [], split, sponsors } = request
  const seconds = cuts.reduce((sum, { from, to }) => sum + to - from, 0)
  return {
    ...request,
    video: { ...video, durationSeconds: Number.isFinite(seconds) ? seconds : null },
    chapters: chaptersIn(chapters, cuts),
    split: split && { ...split, chapters: chaptersIn(split.chapters, cuts) },
    sponsors: sponsors && {
      ...sponsors,
      parts: sponsors.parts.flatMap((part) =>
        inFile(cuts, { from: part.start, to: part.end }).map(({ from, to }) => ({
          ...{ ...part, start: from, end: to },
        })),
      ),
    },
    cuts: cuts.flatMap((cut) => inVideo(request.cuts ?? WHOLE, cut)),
  }
}
