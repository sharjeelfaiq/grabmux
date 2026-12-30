import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import type { Database } from '@shared/backend/database/database'
import { DatabaseProblem } from '@shared/backend/database/migrate'
import { migrations, type Migration } from '@shared/backend/database/migrations'
import { render, screen } from '@testing-library/react-native'
import { StartProblem } from '@/features/app/start-problem'
import { openDatabase } from '@/backend/open-database'
import {
  contentOf,
  expectedContent,
  fillOldDatabase,
  publishedVersions,
} from '../../../../shared/tests/old-databases'
import { closeAll } from '../../native/sqlite'

// The same updates as in desktop/tests/unit/database/updates.test.ts, through the database of the phone.
let folder: string
let file: string
beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'grabmux-updates-'))
  file = join(folder, 'grabmux.db')
})
afterEach(() => {
  closeAll()
  rmSync(folder, { recursive: true, force: true })
})

const latest = migrations.at(-1)!.version
const copyOf = (version: number) => join(folder, `grabmux-before-update-${version}.db`)

/** What an earlier version left on the phone. */
function earlier(steps: readonly Migration[]) {
  const database = new DatabaseSync(file)
  const adapted: Database = {
    exec: (sql) => database.exec(sql),
    transaction: (work) => work,
    prepare: (sql) => {
      const statement = database.prepare(sql)
      const first = (row: unknown) => Object.values(row as object)[0] as unknown
      return {
        run: (...values) => statement.run(...(values as string[])),
        get: () => statement.get(),
        all: () => statement.all(),
        pluck: () =>
          ({ get: () => first(statement.get()), all: () => statement.all().map(first) }) as never,
      }
    },
  }
  database.exec('PRAGMA journal_mode = WAL')
  fillOldDatabase(adapted, steps)
  database.close()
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

const versions = publishedVersions()
const each = versions.length > 0 ? it.each(versions) : it.skip.each([{ tag: 'none', migrations }])
each('an update from the database of $tag keeps everything', ({ migrations: old }) => {
  earlier(old)
  expect(contentOf(openDatabase('grabmux.db', folder))).toEqual(expectedContent(old.length))
  expect(existsSync(copyOf(old.length))).toBe(old.length < latest)
})

it('makes the copy again when an interrupted update left one behind', () => {
  earlier(migrations.slice(0, 1))
  const half = new DatabaseSync(copyOf(1))
  half.exec('CREATE TABLE half (a)')
  half.close()
  expect(contentOf(openDatabase('grabmux.db', folder))).toEqual(expectedContent(1))
  const copy = new DatabaseSync(copyOf(1))
  expect(copy.prepare('SELECT count(*) AS count FROM downloads').get()).toEqual({ count: 3 })
  copy.close()
})

it('changes nothing in the database of a newer version, and says so', async () => {
  earlier([...migrations, { version: latest + 1, sql: 'CREATE TABLE later (a);' }])
  const before = readFileSync(file)
  const { kind, message } = problem(() => openDatabase('grabmux.db', folder))
  expect(kind).toBe('newer')
  expect(readFileSync(file).equals(before)).toBe(true)
  expect(readdirSync(folder)).toEqual(['grabmux.db'])

  await render(<StartProblem reason={message} isExplained />)
  expect(screen.getByText(/newer version of Grabmux saved your settings/)).toBeOnTheScreen()
  expect(screen.queryByText(/could not be opened/)).toBeNull()
})
