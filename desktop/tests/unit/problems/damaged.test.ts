import {
  existsSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  truncateSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import SqliteDatabase, { type Database } from 'better-sqlite3'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { GoodCopies, goodCopies } from '@shared/backend/database/good-copies'
import { HistoryStore } from '@shared/backend/database/history'
import { DamagedDatabase, replaceDamaged } from '@shared/backend/database/open-safely'
import { databaseFiles, openDatabase } from '../../../src/main/database/open-database'

const DAY = 24 * 60 * 60 * 1000
const NOW = Date.parse('2026-12-27T12:00:00Z')

let dir: string
let file: string
let open: Database[] = []
const start = () => {
  const database = openDatabase(file)
  open.push(database)
  return database
}
const close = () => {
  for (const database of open) database.close()
  open = []
}
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'grabmux-damaged-'))
  file = join(dir, 'grabmux.db')
})
afterEach(() => {
  close()
  rmSync(dir, { recursive: true, force: true })
})

/** So many videos that the tables need many pages. */
function save(database: Database, count: number, title = 'A video with a title') {
  const columns = database.prepare('PRAGMA table_info(downloads)').all() as {
    name: string
    type: string
    notnull: number
    dflt_value: unknown
  }[]
  const needed = columns.filter((column) => column.name !== 'id' && column.notnull)
  const add = database.prepare(
    `INSERT INTO downloads (${needed.map(({ name }) => name).join()}) VALUES (${needed.map(() => '?').join()})`,
  )
  database.transaction(() => {
    for (let i = 0; i < count; i++) {
      add.run(
        needed.map(({ name, type }) =>
          name === 'title' ? `${title} ${i} ${'x'.repeat(200)}` : type === 'INTEGER' ? i : `${i}`,
        ),
      )
    }
  })()
}
const videosIn = (database: Database) =>
  database.prepare('SELECT count(*) FROM downloads').pluck().get()
const copies = (database: Database) => new GoodCopies(database, databaseFiles, file)
function damage(): DamagedDatabase {
  try {
    start()
  } catch (error) {
    if (error instanceof DamagedDatabase) return error
    throw error
  }
  throw new Error('It opened')
}

describe('the good copies', () => {
  it('are made once a week, and the newest two stay', () => {
    const database = start()
    const weekly = copies(database)
    for (const [day, videos] of [
      [0, 1],
      [3, 1],
      [7, 1],
      [13, 1],
      [14, 1],
    ] as const) {
      save(database, videos)
      weekly.look(NOW + day * DAY)
    }
    expect(
      goodCopies(databaseFiles, file).map(({ madeAt, videos }) => [(madeAt - NOW) / DAY, videos]),
    ).toEqual([
      [14, 5],
      [7, 3],
    ])
    expect(readdirSync(dir).filter((name) => name.includes('good'))).toEqual([
      'grabmux-good-1.db',
      'grabmux-good-2.db',
    ])
  })

  it('come again after a clock that was years ahead', () => {
    const database = start()
    copies(database).look(NOW + 4000 * DAY)
    save(database, 2)
    copies(database).look(NOW)
    expect(goodCopies(databaseFiles, file).map(({ videos }) => videos)).toContain(2)
  })

  it('are never made from a damaged file', () => {
    const database = start()
    save(database, 2000)
    copies(database).look(NOW)
    close()
    spoil(40)
    const damaged = new SqliteDatabase(file)
    open.push(damaged)
    copies(damaged).look(NOW + 8 * DAY)
    expect(goodCopies(databaseFiles, file)).toMatchObject([{ madeAt: NOW, videos: 2000 }])
  })

  it('forget what Grabmux was doing', () => {
    const database = start()
    const set = database.prepare('INSERT INTO settings VALUES (?, ?)')
    set.run('work', '{"at":1}')
    set.run('theme', '"dark"')
    copies(database).look(NOW)
    const copy = new SqliteDatabase(join(dir, 'grabmux-good-1.db'))
    open.push(copy)
    expect(copy.prepare('SELECT key FROM settings ORDER BY key').pluck().all()).toEqual([
      'goodCopyAt',
      'theme',
    ])
  })

  it('go away with the history, and so does a damaged file', () => {
    writeFileSync(join(dir, 'grabmux-damaged.db'), 'old')
    const database = start()
    const weekly = copies(database)
    save(database, 3)
    weekly.look(NOW)
    weekly.look(NOW + 8 * DAY)
    const history = new HistoryStore(database)
    history.remove(1)
    expect(goodCopies(databaseFiles, file)).toHaveLength(2)
    history.remove()
    expect(readdirSync(dir).filter((name) => /good|damaged/.test(name))).toEqual([])
    // The next look makes one without what was cleared.
    weekly.look(NOW + 9 * DAY)
    expect(goodCopies(databaseFiles, file)).toMatchObject([{ videos: 0 }])
  })
})

/** Writes nonsense over this page. */
function spoil(page: number) {
  const bytes = readFileSync(file)
  bytes.fill(0xa5, page * 4096, (page + 1) * 4096)
  writeFileSync(file, bytes)
}

describe('a damaged file', () => {
  const ways: Record<string, () => void> = {
    emptied: () => truncateSync(file, 0),
    cut: () => truncateSync(file, Math.floor(readFileSync(file).length / 2 / 4096) * 4096 + 100),
    'of another kind': () => writeFileSync(file, 'This is a text and no database. '.repeat(400)),
    'of another program': () => {
      rmSync(file)
      const foreign = new SqliteDatabase(file)
      foreign.exec('CREATE TABLE songs (name TEXT); INSERT INTO songs VALUES (1)')
      foreign.close()
    },
    'with a damaged page at its start': () => spoil(0),
    'with a damaged page in its middle': () => spoil(60),
  }
  beforeEach(() => {
    const database = start()
    save(database, 2000)
    copies(database).look(NOW)
    save(database, 10)
    close()
  })

  it.each(Object.keys(ways))('that is %s opens again with the last good copy', (way) => {
    ways[way]!()
    const before = readFileSync(file)
    const { copy } = damage()
    expect(copy).toMatchObject({ madeAt: NOW, videos: 2000 })
    // Nothing was changed before the user has decided.
    expect(readFileSync(file).equals(before)).toBe(true)
    replaceDamaged(databaseFiles, file, copy)
    expect(videosIn(start())).toBe(2000)
    expect(readFileSync(join(dir, 'grabmux-damaged.db')).equals(before)).toBe(true)
  })

  it.each(Object.keys(ways))('that is %s opens again with empty lists', (way) => {
    ways[way]!()
    damage()
    replaceDamaged(databaseFiles, file)
    const database = start()
    expect(videosIn(database)).toBe(0)
    // The copy is not lost with that choice.
    expect(goodCopies(databaseFiles, file)).toHaveLength(1)
  })

  it('is noticed for every single page', { timeout: 30_000 }, () => {
    const whole = readFileSync(file)
    const pages = Math.floor(whole.length / 4096)
    const missed: number[] = []
    for (let page = 0; page < pages; page++) {
      writeFileSync(file, whole)
      spoil(page)
      try {
        start()
        missed.push(page)
        close()
      } catch (error) {
        expect(error).toBeInstanceOf(DamagedDatabase)
      }
      rmSync(`${file}-wal`, { force: true })
      rmSync(`${file}-shm`, { force: true })
    }
    expect(pages).toBeGreaterThan(100)
    expect(missed).toEqual([])
  })

  it('offers no copy that is damaged itself', () => {
    writeFileSync(join(dir, 'grabmux-good-1.db'), 'nonsense')
    spoil(60)
    expect(damage().copy).toBeUndefined()
  })
})

it('takes a new, empty file for a first start', () => {
  writeFileSync(file, '')
  expect(videosIn(start())).toBe(0)
  expect(existsSync(join(dir, 'grabmux-damaged.db'))).toBe(false)
})
