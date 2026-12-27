import { z } from 'zod'
import type { QualityChoice } from '@shared/quality'
import type { SubtitleChoice } from '@shared/subtitles'
import { savedSubtitles, toColumn } from './saved-subtitles'
import type { Database } from './database'
import { videoColumns, videoRowReader } from './video-rows'

const rowSchema = z.object({
  ...videoColumns,
  folder: z.string(),
  subtitles: savedSubtitles,
})

export interface UnfinishedDownload {
  id: number
  videoId: string
  title: string
  quality: QualityChoice
  subtitles?: SubtitleChoice
  /** Where its partial files are. */
  folder: string
}

/**
 * Remembers where the partial files of each download are. An entry is made when a
 * download starts, so that it is still there after a crash.
 */
export class UnfinishedStore {
  private readonly read = videoRowReader(rowSchema)
  constructor(private readonly database: Database) {}

  /** The newest one first. */
  list(): UnfinishedDownload[] {
    const rows = this.database.prepare('SELECT * FROM unfinished_downloads ORDER BY id DESC').all()
    return this.read(rows)
  }

  find(videoId: string, quality: QualityChoice): UnfinishedDownload | undefined {
    const wanted = JSON.stringify(quality)
    return this.list().find(
      (item) => item.videoId === videoId && JSON.stringify(item.quality) === wanted,
    )
  }

  /** There is one entry for each video and quality. */
  save({ videoId, title, quality, folder, subtitles }: Omit<UnfinishedDownload, 'id'>): void {
    this.database
      .prepare(
        `INSERT INTO unfinished_downloads (video_id, title, quality, folder, started_at, subtitles)
         VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT (video_id, quality)
         DO UPDATE SET title = excluded.title, folder = excluded.folder,
           subtitles = excluded.subtitles`,
      )
      .run(
        videoId,
        title,
        JSON.stringify(quality),
        folder,
        new Date().toISOString(),
        toColumn(subtitles),
      )
  }

  forget(folder: string): void {
    this.database.prepare('DELETE FROM unfinished_downloads WHERE folder = ?').run(folder)
  }
}
