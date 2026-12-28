import { z } from 'zod'

const LONGEST = 300
const text = z.string().trim().max(LONGEST)
export const songSchema = z.object({ title: text.min(1), artist: text, album: text })
/** What music players show about a sound file. An empty text means that nobody knows. */
export type Song = z.infer<typeof songSchema>
export const MAX_SONG_TEXT = LONGEST
