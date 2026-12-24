import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import SqliteDatabase, { type Database } from 'better-sqlite3'
import { migrations as allMigrations, type Migration } from './migrations'

/** Opens the database file, creating or upgrading it first if needed. */
export function openDatabase(
  file: string,
  migrations: readonly Migration[] = allMigrations,
): Database {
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

function migrate(database: Database, migrations: readonly Migration[]): void {
  const current = database.pragma('user_version', { simple: true }) as number
  const latest = migrations.at(-1)?.version ?? 0
  if (current > latest) {
    throw new Error('These settings were saved by a newer version of Grabmux. Update Grabmux.')
  }
  // One transaction: if any step fails, the file stays exactly as it was.
  database
    .transaction(() => {
      for (const { version, sql } of migrations) {
        if (version <= current) continue
        database.exec(sql)
        database.pragma(`user_version = ${version}`)
      }
    })
    .immediate()
}
