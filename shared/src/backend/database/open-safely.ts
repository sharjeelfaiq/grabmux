import { APP_NAME } from '@shared/app-info'
import type { Database } from './database'
import {
  damagedOf,
  goodCopies,
  type CopyFiles,
  type DatabaseFiles,
  type GoodCopy,
} from './good-copies'
import { DatabaseProblem, migrate, openingProblem, refuseNewer, versionOf } from './migrate'
import type { Migration } from './migrations'

/** The user decides how it goes on. Until then, nothing was changed. */
export class DamagedDatabase extends DatabaseProblem {
  constructor(
    /** The newest that can be read. */
    readonly copy: GoodCopy | undefined,
    reason: string,
  ) {
    super(
      'damaged',
      `The file with your settings and history is damaged, so ${APP_NAME} cannot use it. Your saved videos are not affected. The reason was: ${reason}`,
    )
  }
}

/** Opens the database, creating or upgrading it first if needed. It is checked at each start. */
export function openSafely<D extends Database>(
  files: DatabaseFiles<D>,
  file: string,
  migrations?: readonly Migration[],
): D {
  // Nothing is kept beside a database that is only in the memory.
  const isKept = file !== ':memory:'
  let database: D | undefined
  try {
    // Without a file it is a first start, or the user wanted empty lists.
    const isEmptied = isKept && files.sizeOf(file) === 0 && goodCopies(files, file).length > 0
    database = files.open(file)
    // Before anything that could write to it.
    const damage = isKept ? damageOf(database, isEmptied) : undefined
    if (damage) throw new DamagedDatabase(goodCopies(files, file)[0], damage)
    refuseNewer(database, migrations)
    database.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON')
    const base = file.replace(/\.db$/, '')
    const copies = {
      fileFor: (version: number) => `${base}-before-update-${version}.db`,
      remove: files.remove,
    }
    migrate(database, migrations, isKept ? copies : undefined)
    return database
  } catch (error) {
    if (database) files.close(database)
    throw openingProblem(error, () => files.freeBytes(file))
  }
}

/** What is wrong with it, in the words of SQLite. A new file has nothing in it, and that is fine. */
function damageOf(database: Database, isEmptied: boolean): string | undefined {
  try {
    const count = (where: string) =>
      database.prepare(`SELECT count(*) FROM sqlite_master WHERE ${where}`).pluck().get() as number
    if (count('true') === 0 && versionOf(database) === 0) {
      return isEmptied ? 'the file is empty' : undefined
    }
    if (count("name = 'settings'") === 0) return 'the file belongs to another program'
    const state = database.prepare('PRAGMA quick_check(1)').pluck().get()
    return state === 'ok' ? undefined : String(state)
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error)
    if (/malformed|not a database|SQLITE_(CORRUPT|NOTADB)/i.test(reason)) return reason
    // A full drive or a folder without a permission is something else.
    throw error
  }
}

const PARTS = ['', '-wal', '-shm']

/** Keeps the damaged file beside the new one, and begins with this copy or with nothing. */
export function replaceDamaged(files: CopyFiles, file: string, copy?: GoodCopy): void {
  const damaged = damagedOf(file)
  files.remove(damaged)
  for (const part of PARTS) {
    if (files.sizeOf(file + part) !== null) files.move(file + part, damaged + part)
  }
  if (copy) files.copy(copy.file, file)
}
