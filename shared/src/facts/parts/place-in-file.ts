import { z } from 'zod'
import type { QualityChoice } from '@shared/facts/video/quality'
import { siteOf } from '@shared/facts/sites/sites'
import type { SponsorWish } from './sponsors'

/** The pieces of the video that each file has, one after the other. Null for all of the video. */
export const fileCutsSchema = z
  .array(
    z
      .array(z.object({ from: z.number(), /** Null for its end. */ to: z.number().nullable() }))
      .max(10_000)
      .nullable(),
  )
  .max(1000)
export type FileCuts = z.infer<typeof fileCutsSchema>

interface SavedFile {
  videoId: string
  quality: QualityChoice
  files?: unknown[] | undefined
  cuts?: FileCuts | undefined
}
/** Which of the files, and when in it. */
interface PlaceInFile {
  index: number
  seconds: number
}

/**
 * Where a moment of the video is in what was saved of it. "missing" if it was left out, and "unknown" for a
 * file from before Grabmux wrote down how it was cut.
 */
export function placeInFile(
  { videoId, quality, files, cuts }: SavedFile,
  seconds: number,
  sponsorParts: SponsorWish,
): PlaceInFile | 'missing' | 'unknown' {
  if (!cuts) {
    const losesSponsors =
      sponsorParts === 'remove' && siteOf(videoId) === 'youtube' && !quality.keepsSponsors
    return files || quality.part || losesSponsors ? 'unknown' : { index: 0, seconds }
  }
  for (const [index, pieces] of cuts.entries()) {
    let before = 0
    for (const { from, to } of pieces ?? [{ from: 0, to: null }]) {
      if (seconds >= from && (to === null || seconds < to)) {
        return { index, seconds: before + seconds - from }
      }
      before += (to ?? from) - from
    }
  }
  return 'missing'
}
