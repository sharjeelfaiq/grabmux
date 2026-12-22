import { z } from 'zod'

export const qualityChoiceSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('best') }),
  z.object({ kind: z.literal('resolution'), resolution: z.int().positive().max(20_000) }),
  z.object({ kind: z.literal('compatible') }),
  z.object({ kind: z.literal('audio') }),
])
export type QualityChoice = z.infer<typeof qualityChoiceSchema>

export interface AvailableQuality {
  /** The shorter side in pixels, so a 1080 x 1920 Short is 1080. */
  resolution: number
  label: string
  /** Estimated size of video plus audio, or null if it is unknown. */
  estimatedBytes: number | null
}

/** Finds the resolution to use when the wanted one may be missing. */
export function nearestResolution(
  wanted: number,
  available: readonly number[],
): number | undefined {
  const highestFirst = [...available].sort((a, b) => b - a)
  return highestFirst.find((resolution) => resolution <= wanted) ?? highestFirst.at(-1)
}

export const missingResolutionMessage = (wanted: number, used: number) =>
  `This video has no ${wanted}p version. Grabmux will save it at ${used}p.`
