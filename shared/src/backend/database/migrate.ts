import type { Database } from './database'
import { migrations as allMigrations, type Migration } from './migrations'

/** Brings the tables up to date, or leaves everything exactly as it was. */
export function migrate(
  database: Database,
  migrations: readonly Migration[] = allMigrations,
): void {
  const current = database.prepare('PRAGMA user_version').pluck().get() as number
  const latest = migrations.at(-1)?.version ?? 0
  if (current > latest) {
    throw new Error('These settings were saved by a newer version of Grabmux. Update Grabmux.')
  }
  // One transaction: if any step fails, the file stays exactly as it was.
  database.exec('BEGIN IMMEDIATE')
  try {
    for (const { version, sql } of migrations) {
      if (version > current) database.exec(`${sql}; PRAGMA user_version = ${version}`)
    }
    database.exec('COMMIT')
  } catch (error) {
    database.exec('ROLLBACK')
    throw error
  }
}
