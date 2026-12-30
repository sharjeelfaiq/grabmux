import { z } from 'zod'

/** What an AI app hears about a video that it wanted. */
export const aiSaveSchema = z.object({
  id: z.string(),
  title: z.string().nullable(),
  state: z.enum(['reading', 'waiting', 'saving', 'saved', 'not saved', 'stopped']),
  percent: z.number().nullable(),
  files: z.array(z.string()).describe('The paths of the saved files'),
  message: z.string().nullable(),
  /** A short word for programs, like in the answers of the terminal. Older saves have none. */
  problem: z.string().nullable().default(null),
})
export type AiSaveState = z.infer<typeof aiSaveSchema>

/** The same, kept for a day. `at` is when it changed last, in milliseconds. */
export const keptAiSavesSchema = z.array(
  z.object({ at: z.number(), videoId: z.string().nullable(), save: aiSaveSchema }),
)
export type KeptAiSaves = z.infer<typeof keptAiSavesSchema>
