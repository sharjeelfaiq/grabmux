import { z } from 'zod'
import type { QualityChoice } from '@shared/facts/video/quality'
import type { SubtitleChoice } from '@shared/facts/text/subtitles'
import { withoutName } from '@shared/facts/files/video-name'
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

  /** Another name for the video needs no other files. */
  find(videoId: string, quality: QualityChoice): UnfinishedDownload | undefined {
    const keyOf = (one: QualityChoice) => JSON.stringify(withoutName(one))
    const wanted = keyOf(quality)
    return this.list().find((item) => item.videoId === videoId && keyOf(item.quality) === wanted)
  }

  /** There is one entry for each video and quality. */
  save({ videoId, title, quality, folder, subtitles }: Omit<UnfinishedDownload, 'id'>): void {
    const column = JSON.stringify(quality)
    // It may have had another name before.
    this.database
      .prepare('DELETE FROM unfinished_downloads WHERE folder = ? AND quality <> ?')
      .run(folder, column)
    this.database
      .prepare(
        `INSERT INTO unfinished_downloads (video_id, title, quality, folder, started_at, subtitles)
         VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT (video_id, quality)
         DO UPDATE SET title = excluded.title, folder = excluded.folder,
           subtitles = excluded.subtitles`,
      )
      .run(videoId, title, column, folder, new Date().toISOString(), toColumn(subtitles))
  }

  forget(folder: string): void {
    this.database.prepare('DELETE FROM unfinished_downloads WHERE folder = ?').run(folder)
  }
}
