import { z } from 'zod'
import type { QualityChoice } from '@shared/quality'
import type { Database } from './database'
import { readVideoRows, videoColumns } from './video-rows'
import { letGoOfCopy } from './migrate'

const rowSchema = z.object({
  ...videoColumns,
  file_path: z.string(),
  finished_at: z.string().transform((text) => Date.parse(text)),
})

interface SavedVideo {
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
    return readVideoRows(rowSchema, rows).map(
      ({ file_path: file, finished_at: finishedAt, ...item }) => ({ ...item, file, finishedAt }),
    )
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
