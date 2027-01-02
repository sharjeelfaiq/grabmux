import { z } from 'zod'
import { aboutFunction } from '@shared/facts/app/functions'
import { NAMED_FUNCTIONS, type NamedFunction } from './functions'

/**
 * Everything that Grabmux may ever say about its use, and only after a yes (GM-587). Nothing else gets through. A new
 * step or value also needs docs/security.md, the privacy page and a new version of the question.
 */
export const STEPS = {
  opened: { text: 'Grabmux was opened' },
  link: {
    text: 'A link was added',
    values: {
      paste: 'with Paste',
      share: 'with Share',
      copied: 'from a copied link',
      search: 'from the search',
      program: 'from another program',
    },
  },
  choices: { text: 'The choices for a video were shown' },
  download: {
    text: 'Download was pressed',
    values: { video: 'for a video', sound: 'for only the sound' },
  },
  ended: {
    text: 'A download ended',
    values: {
      saved: 'saved',
      stopped: 'stopped by you',
      site: 'failed because of the site',
      device: 'failed because of this device or its connection',
      grabmux: 'failed because of Grabmux',
    },
  },
  used: {
    text: 'A saved video was used',
    values: {
      watched: 'watched',
      listened: 'listened to',
      shared: 'shared',
      favourite: 'made a favourite',
    },
  },
} as const

/** The functions have their names from functions.ts. */
export const FUNCTION_STEP = 'A function was opened'

const keysOf = <T extends object>(values: T) =>
  Object.keys(values) as [Extract<keyof T, string>, ...Extract<keyof T, string>[]]

export const stepSchema = z.discriminatedUnion('step', [
  z.strictObject({ step: z.literal('opened') }),
  z.strictObject({ step: z.literal('link'), value: z.enum(keysOf(STEPS.link.values)) }),
  z.strictObject({ step: z.literal('choices') }),
  z.strictObject({ step: z.literal('download'), value: z.enum(keysOf(STEPS.download.values)) }),
  z.strictObject({ step: z.literal('ended'), value: z.enum(keysOf(STEPS.ended.values)) }),
  z.strictObject({ step: z.literal('used'), value: z.enum(keysOf(STEPS.used.values)) }),
  z.strictObject({ step: z.literal('function'), value: z.enum(NAMED_FUNCTIONS) }),
])
export type Step = z.infer<typeof stepSchema>

export const opens = (value: NamedFunction): Step => ({ step: 'function', value })

/** What goes with each step, and nothing more. */
export const sentSchema = z.strictObject({
  step: stepSchema,
  system: z.enum(['Windows', 'Android']),
  version: z.string(),
  week: z.enum(['first', 'later']),
  /** The random number of this start. */
  number: z.string(),
})
export type Sent = z.infer<typeof sentSchema>

/** Like "A link was added: with Paste". */
export function stepText(step: Step): string {
  if (step.step === 'function') return `${FUNCTION_STEP}: ${aboutFunction(step.value).name}`
  const { text, values } = STEPS[step.step] as { text: string; values?: Record<string, string> }
  return 'value' in step ? `${text}: ${values?.[step.value]}` : text
}

/** The whole list in plain words, one line for each step. */
export const ALL_STEPS: readonly string[] = [
  ...Object.values(STEPS).map((step) =>
    'values' in step ? `${step.text}: ${Object.values(step.values).join(', ')}` : step.text,
  ),
  `${FUNCTION_STEP}: its name, like "${aboutFunction('subtitles').name}"`,
]
