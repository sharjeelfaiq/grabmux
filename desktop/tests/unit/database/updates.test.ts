import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import SqliteDatabase, { type Database } from 'better-sqlite3'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { HistoryStore } from '@shared/backend/database/history'
import { DatabaseProblem, migrate } from '@shared/backend/database/migrate'
import { openSafely } from '@shared/backend/database/open-safely'
import { migrations, type Migration } from '@shared/backend/database/migrations'
import {
  contentOf,
  expectedContent,
  fillOldDatabase,
  publishedVersions,
} from '../../../../shared/tests/old-databases'
import { databaseFiles, openDatabase } from '../../../src/main/database/open-database'

let dir: string
let file: string
const open: Database[] = []
const keep = (database: Database) => {
  open.push(database)
  return database
}
const start = (next?: readonly Migration[]) => keep(openDatabase(file, next))
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'grabmux-updates-'))
  file = join(dir, 'grabmux.db')
})
afterEach(() => {
  vi.useRealTimers()
  for (const database of open.splice(0)) database.close()
  rmSync(dir, { recursive: true, force: true })
})

const latest = migrations.at(-1)!.version
/** The first published version had only the first one. */
const oldest = migrations.slice(0, 1)
const copyOf = (version: number) => join(dir, `grabmux-before-update-${version}.db`)
const version = (database: Database) => database.pragma('user_version', { simple: true })

/** What an earlier version left on the PC. */
function earlier(steps: readonly Migration[] = oldest) {
  const database = new SqliteDatabase(file)
  database.pragma('journal_mode = WAL')
  fillOldDatabase(database, steps)
  database.close()
}
/** The tables as they are in the file, without changing it. */
function rowsIn(name: string) {
  const database = new SqliteDatabase(name, { readonly: true })
  const tables = database
    .prepare("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name")
    .pluck()
    .all() as string[]
  const rows = tables.map((table) => [table, database.prepare(`SELECT * FROM ${table}`).all()])
  // Windows does not delete a file that is open.
  database.close()
  return rows
}
function problem(run: () => unknown): DatabaseProblem {
  try {
    run()
  } catch (error) {
    if (error instanceof DatabaseProblem) return error
    throw error
  }
  throw new Error('Nothing went wrong')
}

describe('an update from every published version', () => {
  const versions = publishedVersions()
  it.skipIf(versions.length === 0)('knows the versions', () => {
    expect(versions.map(({ tag }) => tag)).toEqual(expect.arrayContaining(['1.3.0', '1.5.0']))
  })

  it.for(versions)('$tag keeps everything', ({ migrations: old }) => {
    // A migration that users already have must never change.
    expect(migrations.slice(0, old.length)).toEqual(old)
    earlier(old)
    const before = rowsIn(file)
    const database = start()
    expect(version(database)).toBe(latest)
    expect(contentOf(database)).toEqual(expectedContent(old.length))
    if (old.length < latest) expect(rowsIn(copyOf(old.length))).toEqual(before)
    else expect(readdirSync(dir).filter((name) => name.includes('before'))).toEqual([])
  })
})

it('makes no copy of a new database', () => {
  start()
  expect(readdirSync(dir).filter((name) => name.includes('before'))).toEqual([])
})

it('explains an update that fails, keeps everything, and goes on with a repaired version', () => {
  earlier()
  const before = rowsIn(file)
  const broken = [
    ...migrations,
    { version: latest + 1, sql: 'DROP TABLE downloads; DROP TABLE x;' },
  ]
  const { kind, message } = problem(() => start(broken))
  expect(kind).toBe('failed')
  expect(message).toContain('Nothing was changed or deleted')
  expect(message).toContain(copyOf(1))
  expect(message).toContain('no such table: x')
  expect(rowsIn(file)).toEqual(before)
  expect(rowsIn(copyOf(1))).toEqual(before)
  expect(contentOf(start())).toEqual(expectedContent(1))
})

it('explains a full disk during the update, and goes on when there is space', () => {
  earlier()
  const before = rowsIn(file)
  // SQLite itself then says that the disk is full.
  const grows = `PRAGMA max_page_count = 1; CREATE TABLE large (a); INSERT INTO large VALUES (zeroblob(9000000));`
  const { kind, message } = problem(() =>
    start([...migrations, { version: latest + 1, sql: grows }]),
  )
  expect(kind).toBe('full')
  expect(message).toContain('Free some space')
  expect(rowsIn(file)).toEqual(before)
  expect(contentOf(start())).toEqual(expectedContent(1))
})

it('says the same when the disk is too full to open the database at all', () => {
  const open = () => {
    throw new Error('database or disk is full')
  }
  const files = { open, sizeOf: () => 1 } as unknown as Parameters<typeof openSafely>[0]
  const { kind, message } = problem(() => openSafely(files, ':memory:'))
  expect(kind).toBe('full')
  expect(message).toContain('Free some space')
})

it.each(['unable to open database file', 'Error code 10: disk I/O error'])(
  'looks at the free space when SQLite only says: %s',
  (reason) => {
    const kindWith = (freeBytes: () => number, error: Error = new Error(reason)) => {
      const open = () => {
        throw error
      }
      const files = { open, freeBytes } as unknown as Parameters<typeof openSafely>[0]
      return problem(() => openSafely(files, ':memory:')).kind
    }
    expect(kindWith(() => 0)).toBe('full')
    expect(kindWith(() => 5_000_000)).toBe('failed')
    const unknown = () => {
      throw new Error('The drive does not answer')
    }
    expect(kindWith(unknown)).toBe('failed')
    // In the middle of an update.
    const during = new DatabaseProblem('failed', 'Not updated', { cause: new Error(reason) })
    expect(kindWith(() => 0, during)).toBe('full')
    expect(kindWith(() => 5_000_000, during)).toBe('failed')
    expect(databaseFiles.freeBytes(file)).toBeGreaterThan(0)
  },
)

// This device of Linux is always full.
it.skipIf(!existsSync('/dev/full'))('changes nothing when there is no space for the copy', () => {
  earlier()
  const before = rowsIn(file)
  const database = keep(new SqliteDatabase(file))
  const copies = { fileFor: () => '/dev/full', remove: () => undefined }
  expect(problem(() => migrate(database, migrations, copies)).kind).toBe('full')
  expect(rowsIn(file)).toEqual(before)
})

it('finishes an update that was cut off in the middle', () => {
  earlier()
  // Another program does the same steps and is killed before the last one.
  const steps = migrations
    .slice(1)
    .map(({ sql }) => sql)
    .join(';')
  const library = createRequire(import.meta.url).resolve('better-sqlite3')
  const script = `
    const database = new (require(${JSON.stringify(library)}))(${JSON.stringify(file)})
    database.exec('BEGIN IMMEDIATE; PRAGMA cache_size = 1;' + ${JSON.stringify(steps)})
    process.stdout.write('halfway')
    process.kill(process.pid, 'SIGKILL')`
  expect(spawnSync(process.execPath, ['--eval', script], { encoding: 'utf8' }).stdout).toBe(
    'halfway',
  )
  // The copy was not complete either.
  writeFileSync(copyOf(1), 'half a copy')

  const database = start()
  expect(version(database)).toBe(latest)
  expect(contentOf(database)).toEqual(expectedContent(1))
  expect(rowsIn(copyOf(1)).map(([table]) => table)).toEqual([
    'downloads',
    'queue_items',
    'settings',
  ])
})

it('changes nothing in the database of a newer version, and says so', () => {
  earlier([...migrations, { version: latest + 1, sql: 'CREATE TABLE later (a);' }])
  const before = readFileSync(file)
  const { kind, message } = problem(() => start())
  expect(kind).toBe('newer')
  expect(message).toContain('newer version of Grabmux')
  expect(message).toContain('nothing was changed')
  expect(readFileSync(file).equals(before)).toBe(true)
  expect(readdirSync(dir)).toEqual(['grabmux.db'])
})

describe('the copy from before an update', () => {
  const DAY = 24 * 60 * 60 * 1000
  const startLater = (days: number) => {
    vi.useFakeTimers({ now: Date.now() + days * DAY, toFake: ['Date'] })
    return start()
  }

  it('stays for 30 days', () => {
    earlier()
    start()
    startLater(29)
    expect(existsSync(copyOf(1))).toBe(true)
    startLater(2)
    expect(existsSync(copyOf(1))).toBe(false)
    expect(contentOf(start())).toEqual(expectedContent(1))
  })

  it('goes at the next start when the user clears the history', () => {
    earlier()
    new HistoryStore(start()).remove()
    start()
    expect(existsSync(copyOf(1))).toBe(false)
  })
})
