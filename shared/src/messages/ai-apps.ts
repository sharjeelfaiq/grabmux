import { z } from 'zod'

const aiSetup = z.object({
  /** For the settings file of Claude Desktop. */
  desktop: z.string(),
  /** The commands that add Grabmux to the others. */
  code: z.string(),
  cursor: z.string(),
  vsCode: z.string(),
})
/** What the user pastes into an AI app, so that it finds Grabmux on this PC. */
export type AiSetup = z.infer<typeof aiSetup>

export const aiDeedSchema = z.object({
  /** In milliseconds. */
  at: z.number(),
  did: z.enum(['search', 'list', 'read', 'text', 'save', 'stop', 'find', 'look']),
  /** The words that were searched for, or the title. */
  about: z.string(),
})
/** One thing that an AI app has done with Grabmux. */
export type AiDeed = z.infer<typeof aiDeedSchema>

const aiActivity = z.object({
  /** When an AI app has started Grabmux last. Null if none ever did. */
  connectedAt: z.number().nullable(),
  /** The newest one first. */
  deeds: z.array(aiDeedSchema),
  /** How many videos they are saving now. */
  saving: z.number(),
})
export type AiActivity = z.infer<typeof aiActivity>

export const aiRequests = {
  /** Null where AI apps cannot start Grabmux, as on a phone. */
  'ai:setup': { input: z.undefined(), output: aiSetup.nullable() },
  /** Copies one of the texts above, and nothing else. */
  'ai:copy-setup': { input: z.strictObject({ app: aiSetup.keyof() }), output: z.null() },
  'ai:show-file': { input: z.undefined(), output: z.null() },
  'ai:activity': { input: z.undefined(), output: aiActivity },
  'ai:stop-saves': { input: z.undefined(), output: z.null() },
} as const
