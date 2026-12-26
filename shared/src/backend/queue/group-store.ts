import { z } from 'zod'
import type { Database } from '../database/database'
import type { ListPlace } from '../video/list-folder'
import type { SavedQueueItem } from './queue-store'

const groupSchema = z.object({
  id: z.number(),
  name: z.string(),
  /** How long the numbers in the names of the files are. 0 when they have none. */
  digits: z.number(),
  saved: z.number(),
  is_album: z.number(),
  /** The list whose new videos are saved by themselves. */
  followed_list: z.number().nullable(),
})
type SavedGroup = z.infer<typeof groupSchema>

/** Lists of videos that went to the queue together. A group is there as long as one of them is. */
export class GroupStore {
  constructor(private readonly database: Database) {}

  list(): SavedGroup[] {
    return groupSchema.array().parse(this.database.prepare('SELECT * FROM queue_groups').all())
  }

  add(name: string, digits: number, isAlbum = false, followedList: number | null = null): number {
    const { lastInsertRowid } = this.database
      .prepare(
        'INSERT INTO queue_groups (name, digits, is_album, followed_list) VALUES (?, ?, ?, ?)',
      )
      .run(name, digits, Number(isAlbum), followedList)
    return Number(lastInsertRowid)
  }

  /** The videos that are saved leave the queue, but the group still counts them. */
  countSaved(id: number): void {
    this.database.prepare('UPDATE queue_groups SET saved = saved + 1 WHERE id = ?').run(id)
  }

  /** For which list Grabmux saves this group without the user, if it does. */
  followedList(groupId: number | null): number | null {
    return this.list().find(({ id }) => id === groupId)?.followed_list ?? null
  }

  /** Where the file of a video from a group goes. */
  placeOf({ groupId, numberInList }: Pick<SavedQueueItem, 'groupId' | 'numberInList'>) {
    const group = this.list().find(({ id }) => id === groupId)
    if (!group) return undefined
    const hasNumber = group.digits > 0 && numberInList !== null
    const number = hasNumber ? `${numberInList}`.padStart(group.digits, '0') : null
    const album = group.is_album ? { album: { name: group.name, track: numberInList } } : {}
    return { list: group.name, number, ...album } satisfies ListPlace
  }
}
