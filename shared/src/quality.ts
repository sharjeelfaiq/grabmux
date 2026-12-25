import { z } from 'zod'
import { recordingLimitSchema, type RecordingLimit } from './recording-limit'
import { extrasSchema, extrasText, type Extra } from './extras'
import { partSchema, partText, type Part } from './part'
import { pictureWishSchema, wishNames, type PictureWish } from './picture'
import { splitSchema, type Split } from './split'
import {
  DEFAULT_MP3_LEVEL,
  madeSoundOf,
  mp3LevelSchema,
  SOUND_FORMAT_NAMES,
  soundFormatSchema,
  type Mp3Level,
} from './sound-format'
import { languagesText, soundLanguagesSchema } from './sound-languages'

/** The file types that can hold every video. They keep its picture and sound as they are. */
export const usualContainerSchema = z.enum(['mp4', 'mkv'])
export type UsualContainer = z.infer<typeof usualContainerSchema>
export const DEFAULT_CONTAINER: UsualContainer = 'mp4'
/** The others can hold only some. */
const containerSchema = z.enum([...usualContainerSchema.options, 'webm', 'mov'])
export type Container = z.infer<typeof containerSchema>
export const CONTAINER_NAMES: Record<Container, string> = {
  ...{ mp4: 'MP4', mkv: 'MKV', webm: 'WebM', mov: 'MOV' },
}

/** Settings keep the file type apart from the quality. A download without one is an MKV. */
const container = containerSchema.optional()
/** Without one, the sound that the site plays by itself, which is the original where a site says so. */
const sounds = soundLanguagesSchema.optional()
const picture = pictureWishSchema.optional()
/** The largest size of the file, in megabytes. */
export const maxMbSchema = z.int().positive().max(100_000)
const maxMb = maxMbSchema.optional()
/** Without one, the whole video. */
const part = partSchema.optional()
/** Without one, a single file. */
const split = splitSchema.optional()
/** Without it, what Settings say about the parts that viewers have marked. */
const keepsSponsors = z.literal(true).optional()
/** Of a stream that is still running. Without it, the recording ends with the stream. */
const limit = recordingLimitSchema.optional()
/** Small files beside the video. */
const extras = extrasSchema.optional()
const common = { sounds, part, split, keepsSponsors, limit, extras }

export const qualityChoiceSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('best'), container, picture, maxMb, ...common }),
  z.object({
    kind: z.literal('resolution'),
    resolution: z.int().positive().max(20_000),
    ...{ container, picture, maxMb },
    ...common,
  }),
  z.object({ kind: z.literal('compatible'), maxMb, ...common }),
  /**
   * Without a format, the best sound in the format that the site uses for it. MP3 is the only one with
   * a level.
   */
  z.object({
    kind: z.literal('audio'),
    format: soundFormatSchema.optional(),
    level: mp3LevelSchema.optional(),
    ...common,
  }),
  /** Only the small files, without the video. */
  z.object({ kind: z.literal('files'), ...common }),
])
export type QualityChoice = z.infer<typeof qualityChoiceSchema>
type VideoChoice = Exclude<QualityChoice, { kind: 'audio' | 'files' }>
/** Whether the file has a picture that moves. */
export const isVideoChoice = (choice: QualityChoice): choice is VideoChoice =>
  choice.kind !== 'audio' && choice.kind !== 'files'

/** The level of an MP3, or nothing for everything else. */
export const mp3LevelOf = (choice: QualityChoice): Mp3Level | undefined =>
  choice.kind === 'audio' && choice.format === 'mp3'
    ? (choice.level ?? DEFAULT_MP3_LEVEL)
    : undefined

/** Adds the file type to a choice that does not have a fixed one. */
export const withContainer = (choice: QualityChoice, container: Container): QualityChoice =>
  choice.kind === 'best' || choice.kind === 'resolution' ? { ...choice, container } : choice

/** The same with these wishes for the picture. Only a choice of a resolution can have some. */
export function withPicture(choice: QualityChoice, wish: PictureWish): QualityChoice {
  if (choice.kind !== 'best' && choice.kind !== 'resolution') return choice
  const without = { ...choice }
  delete without.picture
  return Object.values(wish).some(Boolean) ? { ...without, picture: wish } : without
}

/** The same with this largest size in megabytes, or with none. A file with only sound has none. */
export function withMaxMb(choice: QualityChoice, maxMb: number | null): QualityChoice {
  if (!isVideoChoice(choice)) return choice
  const without = { ...choice }
  delete without.maxMb
  return maxMb === null ? without : { ...without, maxMb }
}

/** The same with these languages of the sound, or with none. */
export function withSounds(
  choice: QualityChoice,
  wanted: readonly string[] | undefined,
): QualityChoice {
  const without = { ...choice }
  delete without.sounds
  return wanted?.length ? { ...without, sounds: [...wanted] } : without
}

/** The same for only this part of the video, or for all of it. */
export function withPart(choice: QualityChoice, part: Part | undefined): QualityChoice {
  const without = { ...choice }
  delete without.part
  return part ? { ...without, part } : without
}

/** The same as one file for each chapter, or as a single file. */
export function withSplit(choice: QualityChoice, split: Split | undefined): QualityChoice {
  const without = { ...choice }
  delete without.split
  return split ? { ...without, split } : without
}

/** The same with its sponsor parts, or as Settings say. */
function withSponsors(choice: QualityChoice, keepsSponsors: true | undefined): QualityChoice {
  const without = { ...choice }
  delete without.keepsSponsors
  return keepsSponsors ? { ...without, keepsSponsors } : without
}

function withLimit(choice: QualityChoice, limit: RecordingLimit | undefined): QualityChoice {
  const without = { ...choice }
  delete without.limit
  return limit ? { ...without, limit } : without
}

/** The same with these small files beside it, or with none. */
function withExtras(choice: QualityChoice, extras: Extra[] | undefined): QualityChoice {
  const without = { ...choice }
  delete without.extras
  return extras?.length ? { ...without, extras } : without
}

type OwnPieces = Pick<QualityChoice, 'part' | 'split' | 'keepsSponsors' | 'limit' | 'extras'>

/** What does not depend on the quality, taken over from another choice. */
export const withOwnPieces = (choice: QualityChoice, own: OwnPieces) =>
  withExtras(
    withLimit(
      withSponsors(withSplit(withPart(choice, own.part), own.split), own.keepsSponsors),
      own.limit,
    ),
    own.extras,
  )

/** The name of a choice when no video is known. */
export const qualityName = (choice: QualityChoice): string =>
  [
    nameOf(choice),
    ...(choice.sounds ? [`${languagesText(choice.sounds)} sound`] : []),
    ...(choice.part ? [partText(choice.part)] : []),
    ...(choice.split ? ['one file for each chapter'] : []),
    ...(choice.extras && choice.kind !== 'files' ? [`with ${extrasText(choice.extras)}`] : []),
  ].join(', ')

function nameOf(choice: QualityChoice): string {
  switch (choice.kind) {
    case 'best':
      return `Best quality${details(choice)}`
    case 'resolution':
      return `${choice.resolution}p${details(choice)}`
    case 'compatible':
      return `Plays anywhere${details(choice)}`
    case 'audio':
      return `Audio only${soundFormat(choice)}`
    case 'files':
      return `Only ${extrasText(choice.extras ?? [])}`
  }
}

function soundFormat(choice: QualityChoice): string {
  const level = mp3LevelOf(choice)
  if (level) return ` (MP3, ${level})`
  return choice.kind === 'audio' && choice.format ? ` (${SOUND_FORMAT_NAMES[choice.format]})` : ''
}

interface Details {
  container?: Container
  picture?: PictureWish
  maxMb?: number
}

function details({ container, picture = {}, maxMb }: Details): string {
  const names = [
    ...(container ? [CONTAINER_NAMES[container]] : []),
    ...wishNames(picture),
    ...(maxMb ? [upTo(maxMb)] : []),
  ]
  return names.length > 0 ? ` (${names.join(', ')})` : ''
}
export const upTo = (maxMb: number): string => `up to ${maxMb} MB`

export interface AvailableQuality {
  /** The shorter side in pixels, so a 1080 x 1920 Short is 1080. */
  resolution: number
  label: string
  /** Estimated size of video plus audio, or null if it is unknown. */
  estimatedBytes: number | null
}

/** Which kinds of separate sound a video has. */
export interface AvailableSound {
  hasPicture: boolean
  audio: unknown
  audioM4a: unknown
}

/** Of a site without pictures. A track that lacks one of these gets the best that it has. */
export const ONLY_SOUND: AvailableSound = { hasPicture: false, audio: true, audioM4a: true }

/** The choice itself, or what replaces it for a video that does not have this. */
export const withAvailableSound = (choice: QualityChoice, sound: AvailableSound): QualityChoice =>
  withOwnPieces(withSounds(available(choice, sound), choice.sounds), choice)

function available(choice: QualityChoice, sound: AvailableSound): QualityChoice {
  if (choice.kind === 'files') return choice
  if (!sound.hasPicture) {
    const isM4a = choice.kind === 'audio' && choice.format === 'm4a' && sound.audioM4a
    return isM4a || madeSoundOf(choice) ? choice : { kind: 'audio' }
  }
  if (choice.kind !== 'audio') return choice
  if (!sound.audio) return { kind: 'best' }
  return choice.format === 'm4a' && !sound.audioM4a ? { kind: 'audio' } : choice
}

/** Finds the resolution to use when the wanted one may be missing. */
export function nearestResolution(
  wanted: number,
  available: readonly number[],
): number | undefined {
  const highestFirst = [...available].sort((a, b) => b - a)
  return highestFirst.find((resolution) => resolution <= wanted) ?? highestFirst.at(-1)
}

export const missingResolutionMessage = (wanted: number, used: number, hasWishes = false) =>
  `${hasWishes ? 'With your other choices, this' : 'This'} video has no ${wanted}p version. Grabmux will save it at ${used}p.`
