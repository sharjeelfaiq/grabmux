import { z } from 'zod'
import { failureSchema, type FailureKind } from '@shared/failures'
import type { QualityChoice } from '@shared/quality'
import type { SubtitleChoice } from '@shared/subtitles'
import { savedSubtitles, toColumn } from '../database/saved-subtitles'
import type { Database } from '../database/database'
import { readVideoRows, videoColumns } from '../database/video-rows'

const stateSchema = z.enum(['waiting', 'running', 'failed', 'done'])
type QueueItemState = z.infer<typeof stateSchema>

const rowSchema = z.object({
  ...videoColumns,
  state: stateSchema,
  failure: failureSchema.shape.kind.nullable().catch('unknown'),
  subtitles: savedSubtitles,
})

export interface SavedQueueItem {
  id: number
  videoId: string
  title: string
  quality: QualityChoice
  subtitles?: SubtitleChoice
  state: QueueItemState
  /** Why it failed. Null for every other state. */
  failure: FailureKind | null
}

/** Not for those that are over. */
export const isInQueue = ({ state }: { state: QueueItemState }): boolean =>
  state === 'waiting' || state === 'running'

/** Keeps the queue in the database, so it is still there after a restart. */
export class QueueStore {
  constructor(private readonly database: Database) {}

  /** In the order in which they are downloaded. */
  list(): SavedQueueItem[] {
    const rows = this.database.prepare('SELECT * FROM queue_items ORDER BY position, id').all()
    return readVideoRows(rowSchema, rows)
  }

  add(
    video: { id: string; title: string },
    quality: QualityChoice,
    subtitles?: SubtitleChoice,
  ): number {
    const { lastInsertRowid } = this.database
      .prepare(
        `INSERT INTO queue_items (position, video_id, title, quality, added_at, subtitles)
         SELECT coalesce(max(position), 0) + 1, ?, ?, ?, ?, ? FROM queue_items`,
      )
      .run(
        video.id,
        video.title,
        JSON.stringify(quality),
        new Date().toISOString(),
        toColumn(subtitles),
      )
    return Number(lastInsertRowid)
  }

  /** Adds all of them or none, and answers with their numbers. */
  addAll(videos: readonly { id: string; title: string }[], quality: QualityChoice): number[] {
    const ids: number[] = []
    this.database.transaction(() => videos.forEach((video) => ids.push(this.add(video, quality))))()
    return ids
  }

  /** Corrects what was not known before the video was read. A short link does not name the video. */
  describe(id: number, video: { id: string; title: string }, quality: QualityChoice): void {
    this.database
      .prepare('UPDATE queue_items SET video_id = ?, title = ?, quality = ? WHERE id = ?')
      .run(video.id, video.title, JSON.stringify(quality), id)
  }

  setState(id: number, state: QueueItemState, failure: FailureKind | null = null): void {
    this.database
      .prepare('UPDATE queue_items SET state = ?, failure = ? WHERE id = ?')
      .run(state, failure, id)
  }

  /** Lets two downloads change places. */
  swap(one: number, other: number): void {
    const positionOf = this.database
      .prepare('SELECT position FROM queue_items WHERE id = ?')
      .pluck()
    const move = this.database.prepare('UPDATE queue_items SET position = ? WHERE id = ?')
    this.database.transaction(() => {
      const [first, second] = [positionOf.get(one), positionOf.get(other)]
      move.run(second, one)
      move.run(first, other)
    })()
  }

  remove(id: number): void {
    this.database.prepare('DELETE FROM queue_items WHERE id = ?').run(id)
  }

  /** After a restart: what was interrupted waits again, and what was saved is over. */
  restore(): void {
    this.database.transaction(() => {
      this.database.exec(`
        DELETE FROM queue_items WHERE state = 'done';
        UPDATE queue_items SET state = 'waiting' WHERE state = 'running';
      `)
    })()
  }
}
