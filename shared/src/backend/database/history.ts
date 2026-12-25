import { z } from 'zod'
import type { QualityChoice } from '@shared/quality'
import type { Database } from './database'
import { readVideoRows, videoColumns } from './video-rows'
import { letGoOfCopy } from './migrate'
import { forgetRemembered, remember, remembered, type RememberedVideo } from './remembered'
import { putBack, takeOut, type RemovedRow } from './removed-rows'

const pieces = z.array(z.object({ title: z.string(), file: z.string() }))
type Pieces = z.infer<typeof pieces>

const rowSchema = z.object({
  ...videoColumns,
  file_path: z.string(),
  finished_at: z.string().transform((text) => Date.parse(text)),
  duration_seconds: z.number().nullable(),
  files: z
    .string()
    .nullable()
    .transform((text) => (text === null ? undefined : pieces.parse(JSON.parse(text)))),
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
  /** Those of its chapters, if it was split. */
  files?: Pieces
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

  add(video: NewVideo, quality: QualityChoice, file: string, files?: Pieces): void {
    this.database
      .prepare(
        `INSERT INTO downloads (video_id, title, quality, file_path, finished_at, duration_seconds, files)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        video.id,
        video.title,
        JSON.stringify(quality),
        file,
        new Date().toISOString(),
        video.durationSeconds,
        files ? JSON.stringify(files) : null,
      )
  }

  /** Without a number, all of them. That they were saved is still known, see remembered. */
  remove(id?: number): RemovedRow[] {
    let rows: RemovedRow[] = []
    this.database.transaction(() => {
      rows = takeOut(this.database, 'downloads', id)
      remember(this.database, rows)
    })()
    letGoOfCopy(this.database)
    return rows
  }

  /** Saved videos that the list does not show any more, the newest one first. */
  remembered(): RememberedVideo[] {
    return remembered(this.database)
  }

  forgetRemembered(): void {
    forgetRemembered(this.database)
    letGoOfCopy(this.database)
  }

  /** Each one comes back to its place, which is the time when it was saved. */
  restore(rows: readonly RemovedRow[]): void {
    this.database.transaction(() => {
      for (const row of rows) putBack(this.database, 'downloads', row)
    })()
  }
}
