import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import SqliteDatabase, { type Database } from 'better-sqlite3'
import { migrate } from '@shared/backend/database/migrate'
import type { Migration } from '@shared/backend/database/migrations'

/** Opens the database file, creating or upgrading it first if needed. */
export function openDatabase(file: string, migrations?: readonly Migration[]): Database {
  mkdirSync(dirname(file), { recursive: true })
  const database = new SqliteDatabase(file)
  try {
    database.pragma('journal_mode = WAL')
    database.pragma('foreign_keys = ON')
    migrate(database, migrations)
    return database
  } catch (error) {
    database.close()
    throw error
  }
}
