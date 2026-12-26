import { z } from 'zod'

const aiSetup = z.object({
  /** For the settings file of Claude Desktop. */
  desktop: z.string(),
  /** The command that adds Grabmux to Claude Code. */
  code: z.string(),
})
/** What the user pastes into an AI app, so that it finds Grabmux on this PC. */
export type AiSetup = z.infer<typeof aiSetup>

export const aiRequests = {
  /** Null where AI apps cannot start Grabmux, as on a phone. */
  'ai:setup': { input: z.undefined(), output: aiSetup.nullable() },
  /** Copies one of the texts above, and nothing else. */
  'ai:copy-setup': { input: z.strictObject({ app: aiSetup.keyof() }), output: z.null() },
} as const
