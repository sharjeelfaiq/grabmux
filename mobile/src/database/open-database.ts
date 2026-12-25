import type { Database, Statement } from '@shared/backend/database/database'
import { migrate, openingProblem, refuseNewer, type Copies } from '@shared/backend/database/migrate'
import {
  deleteDatabaseSync,
  openDatabaseSync,
  type SQLiteBindParams,
  type SQLiteDatabase,
} from 'expo-sqlite'

/** Values in order, or one object whose names stand after "@" in the statement. */
function parametersOf(values: unknown[]): SQLiteBindParams {
  const [first] = values
  const isNamed = typeof first === 'object' && first !== null && !(first instanceof Uint8Array)
  if (!isNamed) return values as SQLiteBindParams
  return Object.fromEntries(Object.entries(first).map(([name, value]) => [`@${name}`, value]))
}

const firstColumn = (row: unknown): unknown =>
  row === null || row === undefined ? undefined : Object.values(row as object)[0]

/** Gives Expo's database the functions that the desktop app uses. */
function adapt(database: SQLiteDatabase): Database {
  const prepare = (sql: string, isPlucked = false): Statement => {
    const read = (row: unknown) => (isPlucked ? firstColumn(row) : row)
    return {
      run: (...values) => ({
        lastInsertRowid: database.runSync(sql, parametersOf(values)).lastInsertRowId,
      }),
      get: (...values) => read(database.getFirstSync(sql, parametersOf(values)) ?? undefined),
      all: (...values) => database.getAllSync(sql, parametersOf(values)).map(read),
      pluck: () => prepare(sql, true),
    }
  }
  return {
    prepare: (sql) => prepare(sql),
    exec: (sql) => database.execSync(sql),
    transaction: (work) => () => database.withTransactionSync(work),
  }
}

/** Copies are named like "grabmux-before-update-5.db", with the version of the database. */
const copiesOf = (name: string, folder: string): Copies => ({
  fileFor: (version) => `${folder}/${name.replace(/\.db$/, '')}-before-update-${version}.db`,
  remove: (copy) => {
    try {
      deleteDatabaseSync(copy.slice(copy.lastIndexOf('/') + 1), folder)
    } catch {
      // Expo also complains when it is not there. If it could not be deleted, SQLite says so later,
      // because it never writes over another file.
    }
  },
})

/** Opens the database file, creating or upgrading it first if needed. */
export function openDatabase(name: string, folder?: string): Database {
  let file: SQLiteDatabase | undefined
  try {
    file = openDatabaseSync(name, { useNewConnection: true }, folder)
    const database = adapt(file)
    // Before anything that could write to it.
    refuseNewer(database)
    file.execSync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON')
    migrate(database, undefined, folder === undefined ? undefined : copiesOf(name, folder))
    return database
  } catch (error) {
    file?.closeSync()
    throw openingProblem(error)
  }
}
