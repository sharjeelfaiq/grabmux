import { z } from 'zod'
import { subtitleChoiceSchema, type SubtitleChoice } from '@shared/facts/text/subtitles'

/** Reads a column with a subtitle choice. One that makes no sense counts as no choice. */
export const savedSubtitles = z
  .string()
  .nullable()
  .transform((text): SubtitleChoice | undefined => {
    try {
      return subtitleChoiceSchema.safeParse(JSON.parse(text ?? 'null')).data
    } catch {
      return undefined
    }
  })

export const toColumn = (choice: SubtitleChoice | undefined): string | null =>
  choice ? JSON.stringify(choice) : null
