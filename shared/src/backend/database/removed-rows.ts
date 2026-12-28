import type { Database } from './database'

/** A row as it was when it was taken out of its table. */
export type RemovedRow = { id: number } & Record<string, unknown>

/** The lists from which the user can take something out. */
type ListTable = 'downloads' | 'failed_downloads' | 'queue_items'

/** The number of one row, or those of several. */
export type Which = number | readonly number[]

/**
 * Takes rows out of a list, and answers with them, so that the user can have them back. Several belong into one
 * transaction, because otherwise each change is written to the drive before the next one.
 */
export function takeOut(database: Database, table: ListTable, which?: Which): RemovedRow[] {
  if (which === undefined) {
    const rows = database.prepare(`SELECT * FROM ${table}`).all() as RemovedRow[]
    database.prepare(`DELETE FROM ${table}`).run()
    return rows
  }
  const read = database.prepare(`SELECT * FROM ${table} WHERE id = ?`)
  const remove = database.prepare(`DELETE FROM ${table} WHERE id = ?`)
  return [which].flat().flatMap((id) => {
    const rows = read.all(id) as RemovedRow[]
    remove.run(id)
    return rows
  })
}

/** Another row can have got the same number in the meantime. Then this one gets a new number. */
export function putBack(
  database: Database,
  table: ListTable,
  row: Omit<RemovedRow, 'id'> & { id?: number },
): number {
  const { id, ...rest } = row
  const isFree =
    id !== undefined && !database.prepare(`SELECT 1 FROM ${table} WHERE id = ?`).get(id)
  const values = isFree ? { id, ...rest } : rest
  const names = Object.keys(values)
  const { lastInsertRowid } = database
    .prepare(
      `INSERT INTO ${table} (${names.join(', ')}) VALUES (${names.map(() => '?').join(', ')})`,
    )
    .run(...Object.values(values))
  return Number(lastInsertRowid)
}
