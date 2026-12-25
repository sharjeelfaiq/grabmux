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
  /** Without a format, the best sound in the format that YouTube uses for it. */
  z.object({ kind: z.literal('audio'), format: z.literal('m4a').optional() }),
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
      return 'Plays anywhere'
    case 'audio':
      return `Audio only${choice.format ? ' (M4A)' : ''}`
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

/** Which kinds of separate sound a video has. */
interface AvailableSound {
  hasPicture: boolean
  audio: unknown
  audioM4a: unknown
}

/** The choice itself, or what replaces it for a video that does not have this. */
export function withAvailableSound(choice: QualityChoice, sound: AvailableSound): QualityChoice {
  if (!sound.hasPicture) {
    const isM4a = choice.kind === 'audio' && choice.format && sound.audioM4a
    return isM4a ? choice : { kind: 'audio' }
  }
  if (choice.kind !== 'audio') return choice
  if (!sound.audio) return { kind: 'best' }
  return choice.format && !sound.audioM4a ? { kind: 'audio' } : choice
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
