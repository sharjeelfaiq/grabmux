import { z } from 'zod'
import type { KeptList, ListEntry, RequestInput } from '@shared/api'
import { followSchema } from '@shared/facts/lists/follow'
import { listEntry } from '@shared/messages/lists'
import { qualityChoiceSchema, type QualityChoice } from '@shared/facts/video/quality'
import type { Database } from './database'

const json = <T extends z.ZodType>(schema: T) =>
  z.string().transform((text): z.output<T> => schema.parse(JSON.parse(text)))
const names = json(z.array(z.string()))

const followState = followSchema.omit({ hasBegun: true }).extend({
  /** What the list had when the user switched it on. Null until Grabmux has looked at it. */
  passed: z.array(z.string()).nullable(),
})
export type FollowState = z.infer<typeof followState>

const rowSchema = z.object({
  id: z.number(),
  link: z.string(),
  title: z.string(),
  quality: json(qualityChoiceSchema),
  folder: z.string(),
  looked_at: z
    .string()
    .nullable()
    .transform((text) => (text === null ? null : Date.parse(text))),
  is_gone: z.number(),
  known: names,
  taken: names,
  found: json(z.array(listEntry)),
  follow: json(followState).nullable().catch(null),
  collection: z.number().nullable(),
})
type Row = z.infer<typeof rowSchema>

const used = z.object({ videos: z.number(), bytes: z.number() })

/** What was found in a list, and which of its videos are not new. */
interface Findings {
  /** Looking for new videos can end at these. */
  known: string[]
  /** Not new either, but there can still be new ones after them. */
  taken: string[]
  found: ListEntry[]
}

const shownFollow = ({ passed, ...follow }: FollowState) => ({
  ...follow,
  hasBegun: passed !== null,
})

/** The lists that the user keeps. */
export class KeptListStore {
  constructor(private readonly database: Database) {}

  /** In the order of their names, with how many videos are still new. */
  list(): KeptList[] {
    const saved = this.savedVideos()
    return this.rows()
      .map(({ id, link, title, quality, folder, found, follow, collection, ...row }) => ({
        id,
        link,
        title,
        quality,
        folder,
        lookedAt: row.looked_at,
        isGone: row.is_gone === 1,
        found: found.filter((video) => !saved.has(video.id)).length,
        follow: follow && shownFollow(follow),
        collection,
      }))
      .sort((a, b) => a.title.localeCompare(b.title) || a.id - b.id)
  }

  /** Does nothing if it is kept already. */
  add(list: { link: string; title: string; quality: QualityChoice }, known: string[]): void {
    this.database
      .prepare(
        `INSERT OR IGNORE INTO kept_lists (link, title, quality, folder, known)
         VALUES (?, ?, ?, ?, ?)`,
      )
      .run(
        list.link,
        list.title,
        JSON.stringify(list.quality),
        list.title,
        JSON.stringify([...new Set(known)]),
      )
  }

  change({ id, quality, folder, collection }: Omit<RequestInput<'kept:change'>, 'follow'>): void {
    this.database
      .prepare('UPDATE kept_lists SET quality = ?, folder = ?, collection = ? WHERE id = ?')
      .run(JSON.stringify(quality), folder, collection, id)
  }

  /** Where its new videos go, or null. */
  collection(id: number): number | null {
    return this.rows().find((one) => one.id === id)?.collection ?? null
  }

  /** How its new videos are saved by themselves, or null. */
  follow(id: number): FollowState | null {
    return this.rows().find((one) => one.id === id)?.follow ?? null
  }

  setFollow(id: number, follow: FollowState | null): void {
    this.database
      .prepare('UPDATE kept_lists SET follow = ? WHERE id = ?')
      .run(follow && JSON.stringify(follow), id)
  }

  /** What was saved on this day for the followed lists, without the user. */
  usedOn(day: string): z.infer<typeof used> {
    const row = this.database
      .prepare('SELECT videos, bytes FROM followed_days WHERE day = ?')
      .get(day)
    return row === undefined ? { videos: 0, bytes: 0 } : used.parse(row)
  }

  /** Only the newest day is needed. */
  use(day: string, { videos, bytes }: z.infer<typeof used>): void {
    this.database.prepare('DELETE FROM followed_days WHERE day <> ?').run(day)
    this.database
      .prepare(
        `INSERT INTO followed_days (day, videos, bytes) VALUES (?, ?, ?)
         ON CONFLICT (day) DO UPDATE SET videos = videos + excluded.videos, bytes = bytes + excluded.bytes`,
      )
      .run(day, videos, bytes)
  }

  remove(id: number): void {
    this.database.prepare('DELETE FROM kept_lists WHERE id = ?').run(id)
  }

  findings(id: number): (Findings & { saved: ReadonlySet<string> }) | undefined {
    const row = this.rows().find((one) => one.id === id)
    if (!row) return undefined
    const saved = this.savedVideos()
    const { known, taken } = row
    return { known, taken, found: row.found.filter((video) => !saved.has(video.id)), saved }
  }

  /** The site has answered. When nothing is new any more, the next look can end at all of them. */
  setFindings(id: number, title: string, { known, taken, found }: Findings): void {
    const isDone = found.length === 0
    this.database
      .prepare(
        `UPDATE kept_lists
         SET title = ?, known = ?, taken = ?, found = ?, looked_at = ?, is_gone = 0 WHERE id = ?`,
      )
      .run(
        title,
        JSON.stringify(isDone ? [...new Set([...taken, ...known])] : known),
        JSON.stringify(isDone ? [] : taken),
        JSON.stringify(found),
        new Date().toISOString(),
        id,
      )
  }

  setGone(id: number): void {
    this.database
      .prepare('UPDATE kept_lists SET is_gone = 1, looked_at = ? WHERE id = ?')
      .run(new Date().toISOString(), id)
  }

  /** These are not new any more. Without names, none of those that were found. */
  skip(id: number, videoIds?: readonly string[]): void {
    const row = this.rows().find((one) => one.id === id)
    if (!row) return
    const names = new Set(videoIds ?? row.found.map((video) => video.id))
    this.database
      .prepare('UPDATE kept_lists SET taken = ?, found = ? WHERE id = ?')
      .run(
        JSON.stringify([...new Set([...names, ...row.taken])]),
        JSON.stringify(row.found.filter((video) => !names.has(video.id))),
        id,
      )
  }

  private rows(): Row[] {
    const rows = this.database.prepare('SELECT * FROM kept_lists').all()
    // One row that cannot be read must not hide the others.
    return rows.flatMap((row) => rowSchema.safeParse(row).data ?? [])
  }

  private savedVideos(): Set<string> {
    const ids = this.database
      .prepare('SELECT video_id FROM downloads UNION SELECT video_id FROM remembered_videos')
      .pluck()
      .all()
    return new Set(ids as string[])
  }
}
