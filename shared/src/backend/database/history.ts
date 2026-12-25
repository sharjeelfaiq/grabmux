import { z } from 'zod'
import type { QualityChoice } from '@shared/quality'
import type { Database } from './database'
import { readVideoRows, videoColumns } from './video-rows'
import { letGoOfCopy } from './migrate'
import { putBack, takeOut, type RemovedRow } from './removed-rows'

const rowSchema = z.object({
  ...videoColumns,
  file_path: z.string(),
  finished_at: z.string().transform((text) => Date.parse(text)),
  duration_seconds: z.number().nullable(),
})

interface SavedVideo {
  id: number
  videoId: string
  title: string
  quality: QualityChoice
  file: string
  /** In milliseconds. */
  finishedAt: number
  /** Null for videos from before this was kept. */
  durationSeconds: number | null
}

interface NewVideo {
  id: string
  title: string
  durationSeconds: number | null
}

/** The list of saved videos. It never touches the videos themselves. */
export class HistoryStore {
  constructor(private readonly database: Database) {}

  /** The newest one first. */
  list(): SavedVideo[] {
    const rows = this.database
      .prepare('SELECT * FROM downloads ORDER BY finished_at DESC, id DESC')
      .all()
    return readVideoRows(rowSchema, rows).map(
      ({
        file_path: file,
        finished_at: finishedAt,
        duration_seconds: durationSeconds,
        ...item
      }) => ({
        ...item,
        file,
        finishedAt,
        durationSeconds,
      }),
    )
  }

  add(video: NewVideo, quality: QualityChoice, file: string): void {
    this.database
      .prepare(
        `INSERT INTO downloads (video_id, title, quality, file_path, finished_at, duration_seconds)
         VALUES (?, ?, ?, ?, ?, ?)`,
      )
      .run(
        video.id,
        video.title,
        JSON.stringify(quality),
        file,
        new Date().toISOString(),
        video.durationSeconds,
      )
  }

  /** Without a number, all of them. */
  remove(id?: number): RemovedRow[] {
    const rows = takeOut(this.database, 'downloads', id)
    letGoOfCopy(this.database)
    return rows
  }

  /** Each one comes back to its place, which is the time when it was saved. */
  restore(rows: readonly RemovedRow[]): void {
    this.database.transaction(() => {
      for (const row of rows) putBack(this.database, 'downloads', row)
    })()
  }
}
