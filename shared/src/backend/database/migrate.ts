import { APP_NAME } from '@shared/app-info'
import type { Database } from './database'
import { migrations as allMigrations, type Migration } from './migrations'

/** Why the settings and lists cannot be used, in words for the user. Nothing was changed. */
export class DatabaseProblem extends Error {
  constructor(
    readonly kind: 'newer' | 'full' | 'failed' | 'damaged',
    message: string,
    options?: ErrorOptions,
  ) {
    super(message, options)
  }
}

/** Copies of the database from before an update. They are beside the database. */
interface Copies {
  /** The whole name of the copy of this version of the database. */
  fileFor: (version: number) => string
  /** Does nothing when it is not there. */
  remove: (file: string) => void
}

/** For everything else that can go wrong while the database is opened. */
export function openingProblem(error: unknown, freeBytes: () => number): DatabaseProblem {
  const isKnown = error instanceof DatabaseProblem
  const cause = isKnown && error.kind === 'failed' ? error.cause : error
  // Even the first look at a database needs a little space.
  if (isFull(cause) || (hidesReason(cause) && hasNoSpace(freeBytes))) return noSpace(cause)
  if (isKnown) return error
  return new DatabaseProblem(
    'failed',
    `The settings and history of ${APP_NAME} could not be opened. Nothing was deleted. Check that there is free space, then open ${APP_NAME} again. The reason was: ${whatFailed(error)}`,
    { cause: error },
  )
}

const COPY = 'databaseCopy'
const KEEP_COPY_MS = 30 * 24 * 60 * 60 * 1000
const whatFailed = (error: unknown) => (error instanceof Error ? error.message : String(error))
const isFull = (error: unknown) =>
  /disk is full|SQLITE_FULL|ENOSPC|No space left/i.test(whatFailed(error))
/** SQLite makes small files beside the database. Without room for them, it does not say why it failed. */
const hidesReason = (error: unknown) =>
  /unable to open database file|SQLITE_CANTOPEN|disk I\/O error|SQLITE_IOERR/i.test(
    whatFailed(error),
  )
const SMALL_FILES = 1024 * 1024
function hasNoSpace(freeBytes: () => number): boolean {
  try {
    return freeBytes() < SMALL_FILES
  } catch {
    return false
  }
}
const noSpace = (cause: unknown) =>
  new DatabaseProblem(
    'full',
    `Not enough space to update your settings and history, so nothing was changed. Free some space, then open ${APP_NAME} again.`,
    { cause },
  )
export const versionOf = (database: Database, name = 'main') =>
  database.prepare(`PRAGMA ${name}.user_version`).pluck().get() as number

/** Stops before anything is written if a newer version of the app made this database. */
export function refuseNewer(
  database: Database,
  migrations: readonly Migration[] = allMigrations,
): void {
  if (versionOf(database) <= (migrations.at(-1)?.version ?? 0)) return
  throw new DatabaseProblem(
    'newer',
    `A newer version of ${APP_NAME} saved your settings and history, so nothing was changed. Install the newest version to use them.`,
  )
}

/**
 * Brings the tables up to date, or leaves everything exactly as it was. Before an update it makes a
 * copy, which stays for 30 days or until the user clears the history.
 */
export function migrate(
  database: Database,
  migrations: readonly Migration[] = allMigrations,
  copies?: Copies,
): void {
  refuseNewer(database, migrations)
  const current = versionOf(database)
  const isUpdate = current > 0 && current < (migrations.at(-1)?.version ?? 0)
  let copy: string | undefined
  if (isUpdate && copies) {
    copy = copies.fileFor(current)
    makeCopy(database, current, copy, copies)
  }
  try {
    // One transaction: if any step fails or the PC goes off, the file stays exactly as it was.
    database.exec('BEGIN IMMEDIATE')
    try {
      for (const { version, sql } of migrations) {
        if (version > current) database.exec(`${sql}; PRAGMA user_version = ${version}`)
      }
      if (copy) noteCopy(database, { file: copy, madeAt: Date.now() })
      database.exec('COMMIT')
    } catch (error) {
      // After a full disk, SQLite has already done this itself.
      try {
        database.exec('ROLLBACK')
      } catch {
        // There was nothing left to take back.
      }
      throw error
    }
  } catch (error) {
    throw explain(error, isUpdate, copy)
  }
  if (copies) removeOldCopy(database, copies)
}

function makeCopy(database: Database, version: number, file: string, copies: Copies): void {
  try {
    // One that an interrupted update left behind may be incomplete, and the original is still there.
    copies.remove(file)
    database.prepare('VACUUM INTO ?').run(file)
    database.prepare('ATTACH DATABASE ? AS copy').run(file)
    try {
      const state = database.prepare('PRAGMA copy.quick_check').pluck().get()
      if (state !== 'ok' || versionOf(database, 'copy') !== version) {
        throw new Error(`The copy is not complete: ${String(state)}`)
      }
    } finally {
      database.exec('DETACH DATABASE copy')
    }
  } catch (error) {
    try {
      copies.remove(file)
    } catch {
      // The next start tries again.
    }
    throw explain(error, true)
  }
}

function explain(error: unknown, isUpdate: boolean, copy?: string): unknown {
  // Without an earlier database there is nothing that could be lost.
  if (!isUpdate) return error
  if (isFull(error)) return noSpace(error)
  const where = copy ? ` There is also a copy in ${copy}.` : ''
  return new DatabaseProblem(
    'failed',
    `Your settings and history could not be updated for this version of ${APP_NAME}. Nothing was changed or deleted.${where} Open ${APP_NAME} again. If this stays, do not remove ${APP_NAME}, and report it on GitHub with this reason: ${whatFailed(error)}`,
    { cause: error },
  )
}

const noteCopy = (database: Database, copy: { file: string; madeAt: number }) =>
  database
    .prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)')
    .run(COPY, JSON.stringify(copy))

/** The copy holds the history too, so clearing the history also lets go of the copy. */
export const letGoOfCopy = (database: Database) =>
  database
    .prepare("UPDATE settings SET value = json_set(value, '$.madeAt', 0) WHERE key = ?")
    .run(COPY)

function removeOldCopy(database: Database, copies: Copies): void {
  const saved = database.prepare('SELECT value FROM settings WHERE key = ?').pluck().get(COPY)
  if (typeof saved !== 'string') return
  try {
    const { file, madeAt } = JSON.parse(saved) as { file: string; madeAt: number }
    if (Date.now() - madeAt < KEEP_COPY_MS) return
    copies.remove(file)
    database.prepare('DELETE FROM settings WHERE key = ?').run(COPY)
  } catch {
    // The next start tries again.
  }
}
