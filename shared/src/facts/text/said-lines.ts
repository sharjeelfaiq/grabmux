import { z } from 'zod'

/** What is said at one moment of a saved video. A player shows it from "from" to "to". */
export const saidLineSchema = z.object({
  /** Both in seconds. */
  from: z.number(),
  to: z.number(),
  /** One or two lines. */
  text: z.string(),
})
export type SaidLine = z.infer<typeof saidLineSchema>

/** Subtitles that were saved with a video, in its file or beside it. */
export const savedTrackSchema = z.object({
  id: z.string().regex(/^(beside|inside):[\w-]{1,80}$/),
  /** The language in English, and whether a machine made them. */
  name: z.string().max(120),
})
export type SavedTrack = z.infer<typeof savedTrackSchema>
