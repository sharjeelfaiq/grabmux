import { z } from 'zod'
import type { AppName } from '@shared/facts/app/function-parts'
import { presetsSchema } from '@shared/facts/video/preset'

/** In the order in which they come, if several fit. */
export const HINT_IDS = ['follow', 'several', 'preset', 'collections', 'watch', 'share'] as const
export const hintIdSchema = z.enum(HINT_IDS)
export type HintId = z.infer<typeof hintIdSchema>

/** What the user chose, as a preset that has no name yet. */
export const wishSchema = presetsSchema.element.omit({ id: true, name: true })
export type Wish = z.infer<typeof wishSchema>

/** One hint with what its sentence and its button need. */
export const hintSchema = z.discriminatedUnion('id', [
  z.object({ id: z.literal('follow'), channel: z.string(), link: z.string(), videos: z.number() }),
  z.object({ id: z.literal('collections'), videos: z.number() }),
  z.object({ id: z.literal('preset'), wish: wishSchema }),
  z.object({ id: z.literal('several') }),
  z.object({ id: z.literal('watch') }),
  z.object({ id: z.literal('share') }),
])
export type Hint = z.infer<typeof hintSchema>

/** What the user did, as far as a hint depends on it. It is counted on the device and sent nowhere. */
export const didSchema = z.discriminatedUnion('did', [
  /** One link was pasted, or several at once. */
  z.strictObject({ did: z.literal('paste'), links: z.enum(['one', 'several']) }),
  /** A saved video was opened, or left for the next one with a key or a touch. */
  z.strictObject({ did: z.literal('watch'), knowsWays: z.boolean() }),
  /** A video was started with choices of the user's own, or with the usual ones. */
  z.strictObject({ did: z.literal('choose'), wish: wishSchema.nullable() }),
])
export type Did = z.infer<typeof didSchema>

/** How often something has to happen before its hint can come. */
export const ENOUGH = {
  /** From one channel. */
  videos: 3,
  pastes: 3,
  sameChoices: 3,
  singles: 3,
  /** The single links came within this time. */
  singlesWithinMs: 10 * 60_000,
  saved: 30,
  /** On so many days a hint is shown without an answer. */
  days: 3,
} as const

/** Only a phone has a Share button in other apps. */
export const hintsOn = (app: AppName): readonly HintId[] =>
  app === 'phone' ? HINT_IDS : HINT_IDS.filter((id) => id !== 'share')

const NUMBERS = ['three', 'four', 'five', 'six', 'seven', 'eight', 'nine']
const inWords = (count: number) => NUMBERS[count - 3] ?? `${count}`

/** One sentence or two with at most 15 words, and what the button says. */
export function hintText(hint: Hint, app: AppName): { text: string; button: string } {
  switch (hint.id) {
    case 'follow':
      return {
        text: `You saved ${inWords(hint.videos)} videos from ${hint.channel}. Follow it, and Grabmux finds new ones.`,
        button: 'Follow',
      }
    case 'share':
      return {
        text: 'In YouTube and other apps, press Share and choose Grabmux. No copying needed.',
        button: 'Show how',
      }
    case 'watch':
      return app === 'phone'
        ? {
            text: 'Swipe up for the next video. Hold an edge to play twice as fast.',
            button: 'All touches',
          }
        : {
            text: 'Press the arrow keys for the next video, and Space to pause.',
            button: 'All keys',
          }
    case 'collections':
      return {
        text: `You have ${hint.videos} saved videos. Collections sort them, like folders.`,
        button: 'Make a collection',
      }
    case 'preset':
      return {
        text: 'You chose the same three times. A preset remembers it.',
        button: 'Save as preset',
      }
    case 'several':
      return {
        text: 'You can paste several links at once, each on its own line.',
        button: 'Paste several',
      }
  }
}
