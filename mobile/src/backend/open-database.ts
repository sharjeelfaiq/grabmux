import type { Database, Statement } from '@shared/backend/database/database'
import type { DatabaseFiles } from '@shared/backend/database/good-copies'
import type { TextFile } from '@shared/backend/database/text-file'
import { openSafely } from '@shared/backend/database/open-safely'
import { openDatabaseSync, type SQLiteBindParams, type SQLiteDatabase } from 'expo-sqlite'
import engine from '../../modules/grabmux-engine'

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

type PhoneDatabase = Database & { close: () => void }

const placeOf = (file: string) => {
  const slash = file.lastIndexOf('/')
  return { folder: file.slice(0, slash), name: file.slice(slash + 1) }
}

export const databaseFiles: DatabaseFiles<PhoneDatabase> = {
  open: (file) => {
    const { folder, name } = placeOf(file)
    const database = openDatabaseSync(name, { useNewConnection: true }, folder)
    return { ...adapt(database), close: () => database.closeSync() }
  },
  close: (database) => database.close(),
  freeBytes: (file) => engine.freeNow(placeOf(file).folder),
  sizeOf: (file) => engine.sizeNow(file),
  move: (from, to) => engine.moveNow(from, to),
  copy: (from, to) => engine.copyNow(from, to),
  remove: (file) =>
    ['', '-wal', '-shm', '-journal'].forEach((part) => engine.removeNow(file + part)),
}

/** What is said in the saved videos has a file of its own. */
export const textsIn = (file: string): TextFile => ({
  open: () => databaseFiles.open(file),
  remove: () => databaseFiles.remove(file),
})

/** Opens the database file, creating or upgrading it first if needed. */
export const openDatabase = (name: string, folder: string): Database =>
  openSafely(databaseFiles, `${folder}/${name}`)
