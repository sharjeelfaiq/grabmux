import { z } from 'zod'

/** Small files that can be saved beside a video, or without it. Without a choice, there are none. */
const extraSchema = z.enum(['picture', 'description', 'link', 'details'])
export type Extra = z.infer<typeof extraSchema>
export const extrasSchema = z.array(extraSchema).min(1).max(extraSchema.options.length)
export const EXTRAS: readonly Extra[] = extraSchema.options

export const EXTRA_NAMES: Record<Extra, string> = {
  picture: 'Preview picture',
  description: 'Description',
  link: 'Link to the page',
  details: 'Details file',
}

/** Inside a sentence. */
export const extrasText = (extras: readonly Extra[]): string =>
  extras.map((one) => EXTRA_NAMES[one].toLowerCase()).join(', ')

/** With this one, or without it, always in the same order. */
export const withExtra = (extras: readonly Extra[], extra: Extra, isWanted: boolean): Extra[] =>
  EXTRAS.filter((one) => (one === extra ? isWanted : extras.includes(one)))
