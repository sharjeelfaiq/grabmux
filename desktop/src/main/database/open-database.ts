import { copyFileSync, mkdirSync, renameSync, rmSync, statfsSync, statSync } from 'node:fs'
import { dirname } from 'node:path'
import SqliteDatabase, { type Database } from 'better-sqlite3'
import type { DatabaseFiles } from '@shared/backend/database/good-copies'
import { openSafely } from '@shared/backend/database/open-safely'
import type { TextFile } from '@shared/backend/database/text-file'
import type { Migration } from '@shared/backend/database/migrations'

export const databaseFiles: DatabaseFiles<Database> = {
  open: (file) => {
    mkdirSync(dirname(file), { recursive: true })
    return new SqliteDatabase(file)
  },
  close: (database) => void database.close(),
  freeBytes: (file) => {
    const { bavail, bsize } = statfsSync(dirname(file))
    return bavail * bsize
  },
  sizeOf: (file) => statSync(file, { throwIfNoEntry: false })?.size ?? null,
  move: renameSync,
  copy: copyFileSync,
  remove: (file) => {
    for (const part of ['', '-wal', '-shm', '-journal']) {
      rmSync(file + part, { force: true, maxRetries: 5, retryDelay: 100 })
    }
  },
}

/** What is said in the saved videos has a file of its own. */
export const textsIn = (file: string): TextFile => ({
  open: () => databaseFiles.open(file),
  remove: () => databaseFiles.remove(file),
})

/** Opens the database file, creating or upgrading it first if needed. */
export const openDatabase = (file: string, migrations?: readonly Migration[]): Database =>
  openSafely(databaseFiles, file, migrations)
