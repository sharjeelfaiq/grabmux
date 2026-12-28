import { z } from 'zod'
import { qualityChoiceSchema, type QualityChoice } from '@shared/facts/video/quality'
import type { Database } from './database'
import type { RemovedRow } from './removed-rows'

const rowSchema = z
  .object({
    video_id: z.string(),
    quality: z.string().transform((text) => qualityChoiceSchema.parse(JSON.parse(text))),
    file_path: z.string(),
    finished_at: z.string().transform((text) => Date.parse(text)),
  })
  .transform((row) => ({
    videoId: row.video_id,
    quality: row.quality,
    file: row.file_path,
    finishedAt: row.finished_at,
  }))

/** A video that was saved, and is not in the history any more. */
export interface RememberedVideo {
  videoId: string
  quality: QualityChoice
  file: string
  /** In milliseconds. */
  finishedAt: number
}

/** Keeps the newest file of each video that is taken out of the history. A part never replaces the whole. */
export function remember(database: Database, rows: readonly RemovedRow[]): void {
  const keep = database.prepare(
    `INSERT INTO remembered_videos (video_id, quality, file_path, finished_at)
     VALUES (?, ?, ?, ?)
     ON CONFLICT (video_id) DO UPDATE
       SET quality = excluded.quality, file_path = excluded.file_path,
           finished_at = excluded.finished_at
       WHERE CASE WHEN (excluded.quality ->> '$.part') IS NULL THEN 0 ELSE 1 END
           = CASE WHEN (quality ->> '$.part') IS NULL THEN 0 ELSE 1 END
         AND excluded.finished_at >= finished_at
         OR (excluded.quality ->> '$.part') IS NULL AND (quality ->> '$.part') IS NOT NULL`,
  )
  for (const row of rows) keep.run(row.video_id, row.quality, row.file_path, row.finished_at)
}

/** Without those that the history shows. */
export function remembered(database: Database): RememberedVideo[] {
  const rows = database
    .prepare(
      `SELECT * FROM remembered_videos WHERE video_id NOT IN (SELECT video_id FROM downloads)
       ORDER BY finished_at DESC`,
    )
    .all()
  // One row that cannot be read must not hide the others.
  return rows.flatMap((row) => rowSchema.safeParse(row).data ?? [])
}

export function forgetRemembered(database: Database): void {
  database.prepare('DELETE FROM remembered_videos').run()
}
