import { z } from 'zod'
import { qualityChoiceSchema, type QualityChoice } from '@shared/quality'
import type { Database } from './database'
import { letGoOfCopy } from './migrate'

const rowSchema = z.object({
  id: z.number(),
  video_id: z.string(),
  title: z.string(),
  quality: z.string().transform((text) => qualityChoiceSchema.parse(JSON.parse(text))),
  file_path: z.string(),
  finished_at: z.string().transform((text) => Date.parse(text)),
})

export interface SavedVideo {
  id: number
  videoId: string
  title: string
  quality: QualityChoice
  file: string
  /** In milliseconds. */
  finishedAt: number
}

/** The list of saved videos. It never touches the videos themselves. */
export class HistoryStore {
  constructor(private readonly database: Database) {}

  /** The newest one first. */
  list(): SavedVideo[] {
    const rows = this.database.prepare('SELECT * FROM downloads ORDER BY id DESC').all()
    return rows.flatMap((row) => {
      const parsed = rowSchema.safeParse(row)
      if (!parsed.success) return []
      const { video_id: videoId, file_path: file, finished_at: finishedAt, ...item } = parsed.data
      return [{ ...item, videoId, file, finishedAt }]
    })
  }

  add(video: { id: string; title: string }, quality: QualityChoice, file: string): void {
    this.database
      .prepare(
        `INSERT INTO downloads (video_id, title, quality, file_path, finished_at)
         VALUES (?, ?, ?, ?, ?)`,
      )
      .run(video.id, video.title, JSON.stringify(quality), file, new Date().toISOString())
  }

  remove(id: number): void {
    this.database.prepare('DELETE FROM downloads WHERE id = ?').run(id)
    letGoOfCopy(this.database)
  }

  clear(): void {
    this.database.prepare('DELETE FROM downloads').run()
    letGoOfCopy(this.database)
  }
}
