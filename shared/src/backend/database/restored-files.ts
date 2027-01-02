import { z } from 'zod'
import type { Database } from './database'
import { piecesColumn } from './video-rows'

const rowSchema = z.object({ file_path: z.string(), files: piecesColumn })

/**
 * Writes down where the files of an entry are now. "placed" has each file in the order of the entry, and undefined for
 * one that did not come. Only if all of its videos, sounds and pictures came is the entry one of Grabmux, which may
 * delete and rename its files. Then a file that lies at another old place of it does not belong to it any more.
 * False if there is no such entry.
 */
export function keepRestored(
  database: Database,
  id: number,
  placed: readonly (string | undefined)[],
  isWhole: boolean,
): boolean {
  const row = database.prepare('SELECT file_path, files FROM downloads WHERE id = ?').get(id)
  const entry = rowSchema.safeParse(row).data
  if (!entry || (entry.files?.length ?? 1) !== placed.length) return false
  const placeOf = (before: string, index: number) => placed[index] ?? (isWhole ? '' : before)
  const files = entry.files?.map((one, index) => ({ ...one, file: placeOf(one.file, index) }))
  // The first one can be a text that did not come, and the entry is renamed by this one.
  const file = files ? (files.find((one) => one.file)?.file ?? '') : placeOf(entry.file_path, 0)
  const now = Date.now()
  database.transaction(() => {
    database
      .prepare('UPDATE downloads SET file_path = ?, files = ? WHERE id = ?')
      .run(file, files ? JSON.stringify(files) : null, id)
    if (!isWhole) return
    database
      .prepare('UPDATE downloads SET is_copied = 0, restored_at = ?, backed_up_at = ? WHERE id = ?')
      .run(now, now, id)
  })()
  return true
}

export function keepBackedUp(database: Database, ids: readonly number[]): void {
  const mark = database.prepare('UPDATE downloads SET backed_up_at = ? WHERE id = ?')
  const now = Date.now()
  database.transaction(() => {
    for (const id of ids) mark.run(now, id)
  })()
}
