import { mkdirSync, rmSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import SqliteDatabase, { type Database } from 'better-sqlite3'
import { migrate, openingProblem, refuseNewer, type Copies } from '@shared/backend/database/migrate'
import type { Migration } from '@shared/backend/database/migrations'

/** Copies are named like "grabmux-before-update-5.db", with the version of the database. */
const copiesOf = (file: string): Copies => ({
  fileFor: (version) => join(dirname(file), `${basename(file, '.db')}-before-update-${version}.db`),
  remove: (copy) => rmSync(copy, { force: true, maxRetries: 5, retryDelay: 100 }),
})

/** Opens the database file, creating or upgrading it first if needed. */
export function openDatabase(file: string, migrations?: readonly Migration[]): Database {
  let database: Database | undefined
  try {
    mkdirSync(dirname(file), { recursive: true })
    database = new SqliteDatabase(file)
    // Before anything that could write to it.
    refuseNewer(database, migrations)
    database.pragma('journal_mode = WAL')
    database.pragma('foreign_keys = ON')
    migrate(database, migrations, file === ':memory:' ? undefined : copiesOf(file))
    return database
  } catch (error) {
    database?.close()
    throw openingProblem(error)
  }
}
