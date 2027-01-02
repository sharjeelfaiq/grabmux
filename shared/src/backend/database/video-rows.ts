import { z } from 'zod'
import { qualityChoiceSchema } from '@shared/facts/video/quality'

/** The columns that every list of videos has. */
export const videoColumns = {
  id: z.number(),
  video_id: z.string(),
  title: z.string(),
  quality: z.string().transform((text) => qualityChoiceSchema.parse(JSON.parse(text))),
}

const pieces = z.array(z.object({ title: z.string(), file: z.string() }))
export type Pieces = z.infer<typeof pieces>
/** The names and places of the files, for a video that has several. */
export const piecesColumn = z
  .string()
  .nullable()
  .transform((text) => (text === null ? undefined : pieces.parse(JSON.parse(text))))

type Read<Row> = Omit<Row, 'video_id'> & { videoId: string }

const isSame = (one: Record<string, unknown>, other: Record<string, unknown>): boolean =>
  Object.keys(one).every((name) => one[name] === other[name])

/**
 * Reads the rows of such a list, and leaves out those that make no sense. A row that has not changed
 * since the last time is not checked again, because a phone needs seconds for thousands of them.
 */
export function videoRowReader<Row extends { id: number; video_id: string }>(
  schema: z.ZodType<Row>,
): (rows: unknown[]) => Read<Row>[] {
  let known = new Map<unknown, { row: Record<string, unknown>; read: Read<Row> | undefined }>()
  const read = (row: unknown): Read<Row> | undefined => {
    const parsed = schema.safeParse(row)
    if (!parsed.success) return undefined
    const { video_id: videoId, ...item } = parsed.data
    return { ...item, videoId }
  }
  return (rows) => {
    const before = known
    known = new Map()
    return (rows as Record<string, unknown>[]).flatMap((row) => {
      const last = before.get(row['id'])
      const now = last && isSame(row, last.row) ? last : { row, read: read(row) }
      known.set(row['id'], now)
      return now.read ?? []
    })
  }
}
