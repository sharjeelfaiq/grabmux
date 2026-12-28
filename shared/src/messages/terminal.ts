import { z } from 'zod'

const terminalSetup = z.object({
  /** Terminals that are opened now know the command. */
  isOn: z.boolean(),
  /** Saves a video. */
  example: z.string(),
  /** Makes the command known. */
  switchOn: z.string(),
})
export type TerminalSetup = z.infer<typeof terminalSetup>

export const terminalRequests = {
  /** Null where there is no such command, as on a phone. */
  'terminal:setup': { input: z.undefined(), output: terminalSetup.nullable() },
  /** Copies one of the two lines above, and nothing else. */
  'terminal:copy': {
    input: z.strictObject({ line: z.enum(['example', 'switchOn']) }),
    output: z.null(),
  },
} as const
