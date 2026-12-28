import { z } from 'zod'
import { failureSchema, type FailureKind } from '@shared/facts/problems/failures'
import type { QualityChoice } from '@shared/facts/video/quality'
import type { SubtitleChoice } from '@shared/facts/text/subtitles'
import { withShownTitle } from '@shared/facts/files/video-name'
import { savedSubtitles, toColumn } from '@shared/backend/database/saved-subtitles'
import type { Database } from '@shared/backend/database/database'
import { putBack, takeOut, type RemovedRow } from '@shared/backend/database/removed-rows'
import { videoColumns, videoRowReader } from '@shared/backend/database/video-rows'
import { GroupStore } from './group-store'

const stateSchema = z.enum(['waiting', 'running', 'failed', 'done'])
type QueueItemState = z.infer<typeof stateSchema>

const rowSchema = z.object({
  ...videoColumns,
  state: stateSchema,
  failure: failureSchema.shape.kind.nullable().catch('unknown'),
  subtitles: savedSubtitles,
  group_id: z.number().nullable(),
  place: z.number().nullable(),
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
  /** Only for videos of a list that went to the queue together. */
  groupId: number | null
  /** The number of the video in that list. */
  numberInList: number | null
}

interface NewItem {
  id: string
  title: string
  place?: number
}

/** Not for those that are over. */
export const isInQueue = ({ state }: { state: QueueItemState }): boolean =>
  state === 'waiting' || state === 'running'

/** Keeps the queue in the database, so it is still there after a restart. */
export class QueueStore {
  private readonly read = videoRowReader(rowSchema)
  readonly groups: GroupStore

  constructor(private readonly database: Database) {
    this.groups = new GroupStore(database)
  }

  /** In the order in which they are downloaded. */
  list(): SavedQueueItem[] {
    const rows = this.database.prepare('SELECT * FROM queue_items ORDER BY position, id').all()
    return this.read(rows).map((row) => {
      const { group_id: groupId, place: numberInList, ...item } = row
      return { ...withShownTitle(item), groupId, numberInList }
    })
  }

  add(
    video: NewItem,
    quality: QualityChoice,
    subtitles?: SubtitleChoice,
    groupId?: number,
  ): number {
    const { lastInsertRowid } = this.database
      .prepare(
        `INSERT INTO queue_items (position, video_id, title, quality, added_at, subtitles, group_id, place)
         SELECT coalesce(max(position), 0) + 1, ?, ?, ?, ?, ?, ?, ? FROM queue_items`,
      )
      .run(
        video.id,
        video.title,
        JSON.stringify(quality),
        new Date().toISOString(),
        toColumn(subtitles),
        groupId ?? null,
        video.place ?? null,
      )
    return Number(lastInsertRowid)
  }

  /** Adds all of them or none, and answers with their numbers. */
  addAll(
    videos: readonly (NewItem & { subtitles?: SubtitleChoice })[],
    quality: QualityChoice,
    groupId?: number,
  ): number[] {
    const ids: number[] = []
    this.database.transaction(() =>
      videos.forEach((video) => ids.push(this.add(video, quality, video.subtitles, groupId))),
    )()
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

  /** Gives these downloads their places in this order. The others stay where they are. */
  arrange(ids: readonly number[]): void {
    const wanted = new Set(ids)
    const rows = this.database
      .prepare('SELECT id, position FROM queue_items ORDER BY position, id')
      .all() as { id: number; position: number }[]
    const positions = rows.filter(({ id }) => wanted.has(id)).map(({ position }) => position)
    const move = this.database.prepare('UPDATE queue_items SET position = ? WHERE id = ?')
    this.database.transaction(() => ids.forEach((id, index) => move.run(positions[index], id)))()
  }

  /** What the user wants instead. The place stays. */
  change(id: number, quality: QualityChoice, subtitles?: SubtitleChoice): void {
    this.database
      .prepare('UPDATE queue_items SET quality = ?, subtitles = ? WHERE id = ?')
      .run(JSON.stringify(quality), toColumn(subtitles), id)
  }

  remove(ids: readonly number[]): RemovedRow[] {
    const rows: RemovedRow[] = []
    this.database.transaction(() =>
      ids.forEach((id) => rows.push(...takeOut(this.database, 'queue_items', id))),
    )()
    return rows
  }

  /** Brings it back to its place, and answers with its number. It waits if it was running. */
  putBack(row: RemovedRow): number {
    let id = 0
    this.database.transaction(() => {
      const { position, state } = row
      const isTaken = this.database
        .prepare('SELECT 1 FROM queue_items WHERE position = ?')
        .get(position)
      if (isTaken) {
        this.database
          .prepare('UPDATE queue_items SET position = position + 1 WHERE position >= ?')
          .run(position)
      }
      const waits = state === 'running' ? 'waiting' : state
      id = putBack(this.database, 'queue_items', { ...row, state: waits })
    })()
    return id
  }

  /** After a restart: what was interrupted waits again, and what was saved is over. */
  restore(): void {
    this.database.transaction(() => {
      this.database.exec(`
        DELETE FROM queue_items WHERE state = 'done';
        DELETE FROM queue_groups
          WHERE id NOT IN (SELECT group_id FROM queue_items WHERE group_id IS NOT NULL);
        UPDATE queue_items SET state = 'waiting' WHERE state = 'running';
      `)
    })()
  }
}
