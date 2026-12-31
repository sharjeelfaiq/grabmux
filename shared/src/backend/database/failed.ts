import { z } from 'zod'
import { failureSchema, type FailureKind } from '@shared/facts/problems/failures'
import type { DownloadChoice } from '@shared/backend/downloads/job'
import type { Database } from './database'
import { clearGoodCopies } from './good-copies'
import { letGoOfCopy } from './migrate'
import { putBack, takeOut, type RemovedRow, type Which } from './removed-rows'
import { savedSubtitles, toColumn } from './saved-subtitles'
import { videoColumns, videoRowReader } from './video-rows'

const rowSchema = z.object({
  ...videoColumns,
  subtitles: savedSubtitles,
  failure: failureSchema.shape.kind.catch('unknown'),
  log: z.string().nullable(),
  engine: z.string().nullable(),
  failed_at: z.string().transform((text) => Date.parse(text)),
})

export interface FailedVideo extends DownloadChoice {
  id: number
  videoId: string
  title: string
  failure: FailureKind
  /** The name of its log in the folder of the logs. */
  log: string | null
  /** The version of yt-dlp that was used last. Null for those from before Grabmux kept it. */
  engine: string | null
  /** In milliseconds. */
  failedAt: number
}

/** Downloads that failed for good, each video once, with its last reason. */
export class FailedStore {
  private readonly read = videoRowReader(rowSchema)
  constructor(private readonly database: Database) {}

  /** The newest one first. */
  list(): FailedVideo[] {
    const rows = this.database
      .prepare('SELECT * FROM failed_downloads ORDER BY failed_at DESC, id DESC')
      .all()
    return this.read(rows).map(({ failed_at: failedAt, ...item }) => ({
      ...item,
      failedAt,
    }))
  }

  add(
    video: { id: string; title: string },
    { quality, subtitles }: DownloadChoice,
    { kind, log }: { kind: FailureKind; log: string | null },
    failedAt = Date.now(),
  ): void {
    this.database
      .prepare(
        `INSERT OR REPLACE INTO failed_downloads
         (video_id, title, quality, subtitles, failure, log, failed_at, engine)
         VALUES (?, ?, ?, ?, ?, ?, ?, (SELECT engine FROM failed_downloads WHERE video_id = ?))`,
      )
      .run(
        video.id,
        video.title,
        JSON.stringify(quality),
        toColumn(subtitles),
        kind,
        log,
        new Date(failedAt).toISOString(),
        video.id,
      )
  }

  noteEngine(videoId: string, version: string): void {
    this.database
      .prepare('UPDATE failed_downloads SET engine = ? WHERE video_id = ?')
      .run(version, videoId)
  }

  /** Without a number, all of them. */
  remove(which?: Which): RemovedRow[] {
    let rows: RemovedRow[] = []
    this.database.transaction(() => {
      rows = takeOut(this.database, 'failed_downloads', which)
    })()
    letGoOfCopy(this.database)
    if (which === undefined) clearGoodCopies(this.database)
    return rows
  }

  /** Leaves out a video that has failed again or was saved in the meantime. */
  restore(row: RemovedRow): boolean {
    const isKnown = this.database
      .prepare(
        `SELECT 1 FROM failed_downloads WHERE video_id = @videoId
         UNION SELECT 1 FROM downloads WHERE video_id = @videoId AND finished_at > @failedAt`,
      )
      .get({ videoId: row['video_id'], failedAt: row['failed_at'] })
    if (isKnown) return false
    putBack(this.database, 'failed_downloads', row)
    return true
  }
}
