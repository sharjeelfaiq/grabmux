import { z } from 'zod'
import { qualityChoiceSchema } from '@shared/quality'

/** The columns that every list of videos has. */
export const videoColumns = {
  id: z.number(),
  video_id: z.string(),
  title: z.string(),
  quality: z.string().transform((text) => qualityChoiceSchema.parse(JSON.parse(text))),
}

/** Reads the rows of such a list, and leaves out those that make no sense. */
export function readVideoRows<Row extends { video_id: string }>(
  schema: z.ZodType<Row>,
  rows: unknown[],
): (Omit<Row, 'video_id'> & { videoId: string })[] {
  return rows.flatMap((row) => {
    const parsed = schema.safeParse(row)
    if (!parsed.success) return []
    const { video_id: videoId, ...item } = parsed.data
    return [{ ...item, videoId }]
  })
}
