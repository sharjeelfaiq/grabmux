import { z } from 'zod'
import { FAVOURITES, MOST_COLLECTIONS, type Collection, type CollectionChange } from '@shared/api'
import type { Database } from './database'

const rows = z.array(z.object({ id: z.number(), name: z.string() }))

/** The numbers of its collections, in the row of a saved video. */
export const collectionsColumn = z.string().transform((text): number[] => {
  try {
    return z.array(z.number()).parse(JSON.parse(text))
  } catch {
    return []
  }
})

/** Capital letters make no difference. */
const plain = (name: string) => name.trim().toLocaleLowerCase()

/**
 * The collections of the user. Which video is in which one stands in the row of the video, so it goes and
 * comes back with it. The number of a collection is never used again.
 */
export class CollectionStore {
  constructor(private readonly database: Database) {}

  list(): Collection[] {
    return rows.parse(
      this.database.prepare('SELECT id, name FROM collections ORDER BY place, id').all(),
    )
  }

  change(wish: CollectionChange): Collection[] {
    this.database.transaction(() => {
      switch (wish.do) {
        case 'add':
          this.put(this.add(wish.name), wish.videos)
          break
        case 'rename':
          this.rename(wish.id, wish.name)
          break
        case 'move':
          this.move(wish.id, wish.by)
          break
        case 'remove':
          this.remove(wish.id)
          break
        case 'put':
          this.put(wish.id, wish.add, wish.takeOut)
      }
    })()
    return this.list()
  }

  /** Answers with its number, also if there was one with this name. Null if there are too many. */
  add(name: string): number | null {
    const all = this.list()
    const present = all.find((one) => plain(one.name) === plain(name))
    if (present) return present.id
    if (all.length >= MOST_COLLECTIONS) return null
    const { lastInsertRowid } = this.database
      .prepare('INSERT INTO collections (name, place) VALUES (?, ?)')
      .run(name, all.length)
    const id = Number(lastInsertRowid)
    this.setOrder([...all.map((one) => one.id), id])
    return id
  }

  /** Videos that are not there any more are left out. */
  put(id: number | null, videos: readonly number[], takeOut: readonly number[] = []): void {
    if (id === null || !this.has(id)) return
    const read = this.database.prepare('SELECT collections FROM downloads WHERE id = ?').pluck()
    const write = this.database.prepare('UPDATE downloads SET collections = ? WHERE id = ?')
    const set = (video: number, isIn: boolean) => {
      const text = read.get(video)
      if (text === undefined) return
      const others = collectionsColumn.parse(text).filter((one) => one !== id)
      write.run(JSON.stringify(isIn ? [...others, id] : others), video)
    }
    for (const video of videos) set(video, true)
    for (const video of takeOut) set(video, false)
  }

  /** The favourites are always there. They have no name to change and no place, and cannot be removed. */
  has(id: number): boolean {
    return id === FAVOURITES.id || this.list().some((one) => one.id === id)
  }

  /** Two with the same name could not be told apart. */
  private rename(id: number, name: string): void {
    const isTaken = this.list().some((one) => one.id !== id && plain(one.name) === plain(name))
    if (isTaken) return
    this.database.prepare('UPDATE collections SET name = ? WHERE id = ?').run(name, id)
  }

  private move(id: number, by: number): void {
    const ids = this.list().map((one) => one.id)
    const from = ids.indexOf(id)
    const to = from + by
    if (from === -1 || to < 0 || to >= ids.length) return
    ids.splice(from, 1)
    ids.splice(to, 0, id)
    this.setOrder(ids)
  }

  private remove(id: number): void {
    this.database.prepare('DELETE FROM collections WHERE id = ?').run(id)
    this.database.prepare('UPDATE kept_lists SET collection = NULL WHERE collection = ?').run(id)
  }

  private setOrder(ids: readonly number[]): void {
    const place = this.database.prepare('UPDATE collections SET place = ? WHERE id = ?')
    for (const [index, id] of ids.entries()) place.run(index, id)
  }
}
