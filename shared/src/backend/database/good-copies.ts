import type { Database } from './database'

/** What an app does with the files of its database. All of them are named with their whole path. */
export interface CopyFiles {
  /** Null if there is no such file. */
  sizeOf: (file: string) => number | null
  /** Takes the place of what is there. */
  move: (from: string, to: string) => void
  copy: (from: string, to: string) => void
  /** Also what SQLite keeps beside it. Does nothing when it is not there. */
  remove: (file: string) => void
}
export interface DatabaseFiles<D extends Database = Database> extends CopyFiles {
  /** Opens or creates it, and nothing else. */
  open: (file: string) => D
  close: (database: D) => void
  /** How much room there is where this file is. */
  freeBytes: (file: string) => number
}

/** A copy that the user can go back to. */
export interface GoodCopy {
  file: string
  madeAt: number
  /** How many saved videos it knows. */
  videos: number
}

const EVERY_MS = 7 * 24 * 60 * 60 * 1000
const FIRST_LOOK_MS = 60_000
const LOOK_EVERY_MS = 6 * 60 * 60 * 1000
const MADE_AT = 'goodCopyAt'
/** These say what Grabmux was doing at that moment, which is long over when a copy is needed. */
const OF_THE_MOMENT = "'work', 'cutOff', 'placed'"

const isDatabase = (file: string) => file.endsWith('.db')
const beside = (file: string, name: string) =>
  `${isDatabase(file) ? file.slice(0, -'.db'.length) : file}-${name}.db`
const copiesOf = (file: string) => [beside(file, 'good-1'), beside(file, 'good-2')]
export const damagedOf = (file: string) => beside(file, 'damaged')

/** The good copies beside this database, the newest first. */
export function goodCopies<D extends Database>(files: DatabaseFiles<D>, file: string): GoodCopy[] {
  return copiesOf(file)
    .flatMap((copy) => readCopy(files, copy) ?? [])
    .sort((a, b) => b.madeAt - a.madeAt)
}

function readCopy<D extends Database>(files: DatabaseFiles<D>, file: string): GoodCopy | undefined {
  if (!files.sizeOf(file)) return undefined
  let database: D | undefined
  try {
    database = files.open(file)
    const one = (sql: string) => database!.prepare(sql).pluck().get()
    if (one('PRAGMA quick_check(1)') !== 'ok') return undefined
    const madeAt = Number(one(`SELECT value FROM settings WHERE key = '${MADE_AT}'`))
    return { file, madeAt, videos: one('SELECT count(*) FROM downloads') as number }
  } catch {
    return undefined
  } finally {
    if (database) files.close(database)
  }
}

const watched = new WeakMap<Database, GoodCopies>()

/** The copies hold the history too, so whoever clears it lets go of them. */
export const clearGoodCopies = (database: Database): void => watched.get(database)?.clear()

/** Makes a copy of the settings and lists once a week, and keeps the newest two. */
export class GoodCopies {
  constructor(
    private readonly database: Database,
    private readonly files: CopyFiles,
    private readonly file: string,
  ) {
    watched.set(database, this)
  }

  /** Later than the start, so that it cannot slow it down. Grabmux may stay open for weeks. */
  start(): void {
    const look = () => this.look()
    for (const timer of [setTimeout(look, FIRST_LOOK_MS), setInterval(look, LOOK_EVERY_MS)]) {
      // In Node, Grabmux must not stay open only for this. A phone answers with a number.
      const inNode = timer as { unref?: () => void } | undefined
      inNode?.unref?.()
    }
  }

  /** Makes one if the newest is a week old. A full drive is no reason to disturb anyone. */
  look(now = Date.now()): void {
    const unfinished = beside(this.file, 'good-new')
    try {
      const newest = Number(this.setting(MADE_AT) ?? 0)
      // A clock that was wrong must not stop the copies for years.
      if (newest <= now && now - newest < EVERY_MS) return
      this.files.remove(unfinished)
      this.make(unfinished, now)
      const [first, second] = copiesOf(this.file) as [string, string]
      if (this.files.sizeOf(first) !== null) this.files.move(first, second)
      this.files.move(unfinished, first)
      this.save(MADE_AT, now)
    } catch {
      try {
        this.files.remove(unfinished)
      } catch {
        // The next one takes its place.
      }
    }
  }

  clear(): void {
    for (const file of [...copiesOf(this.file), damagedOf(this.file)]) {
      try {
        this.files.remove(file)
      } catch {
        // Another program reads it. It is replaced after the next two weeks.
      }
    }
    this.save(MADE_AT, 0)
  }

  private make(copy: string, now: number): void {
    const { database } = this
    if (database.prepare('PRAGMA quick_check(1)').pluck().get() !== 'ok') throw new Error('Damaged')
    database.prepare('VACUUM INTO ?').run(copy)
    database.prepare('ATTACH DATABASE ? AS good').run(copy)
    try {
      database.exec(`DELETE FROM good.settings WHERE key IN (${OF_THE_MOMENT})`)
      database
        .prepare('INSERT OR REPLACE INTO good.settings (key, value) VALUES (?, ?)')
        .run(MADE_AT, JSON.stringify(now))
      const state = database.prepare('PRAGMA good.quick_check(1)').pluck().get()
      if (state !== 'ok') throw new Error('The copy is not complete')
    } finally {
      database.exec('DETACH DATABASE good')
    }
  }

  private setting(key: string): unknown {
    return this.database.prepare('SELECT value FROM settings WHERE key = ?').pluck().get(key)
  }

  private save(key: string, value: number): void {
    this.database
      .prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)')
      .run(key, JSON.stringify(value))
  }
}
