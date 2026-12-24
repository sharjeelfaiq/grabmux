import { z } from 'zod'

/** The file type of a video. Both keep YouTube's picture and sound as they are. */
export const containerSchema = z.enum(['mp4', 'mkv'])
export type Container = z.infer<typeof containerSchema>
export const DEFAULT_CONTAINER: Container = 'mp4'

/** Settings keep the file type apart from the quality. A download without one is an MKV. */
const container = containerSchema.optional()

export const qualityChoiceSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('best'), container }),
  z.object({
    kind: z.literal('resolution'),
    resolution: z.int().positive().max(20_000),
    container,
  }),
  z.object({ kind: z.literal('compatible') }),
  z.object({ kind: z.literal('audio') }),
])
export type QualityChoice = z.infer<typeof qualityChoiceSchema>

/** Adds the file type to a choice that does not have a fixed one. */
export const withContainer = (choice: QualityChoice, container: Container): QualityChoice =>
  choice.kind === 'best' || choice.kind === 'resolution' ? { ...choice, container } : choice

/** The name of a choice when no video is known. */
export function qualityName(choice: QualityChoice): string {
  switch (choice.kind) {
    case 'best':
      return `Best quality${inContainer(choice.container)}`
    case 'resolution':
      return `${choice.resolution}p${inContainer(choice.container)}`
    case 'compatible':
      return 'Plays anywhere (MP4)'
    case 'audio':
      return 'Audio only'
  }
}

const inContainer = (container?: Container) => (container ? ` (${container.toUpperCase()})` : '')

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
