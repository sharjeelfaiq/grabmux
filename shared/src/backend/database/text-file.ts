import type { Database } from './database'
import { DESCRIPTIONS, lettersBelow } from './descriptions'
import { addToIndex, areWhole, BELOW, createIndexes, dropIndexes, SAID } from './text-index'

/** What the app does with the file of the texts. */
export interface TextFile {
  open: () => Database & { close: () => unknown }
  /** Also what SQLite keeps beside it. */
  remove: () => void
}

const TABLES = `
  CREATE TABLE IF NOT EXISTS texts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    video_id TEXT NOT NULL UNIQUE,
    title TEXT NOT NULL,
    track TEXT,
    tracks TEXT NOT NULL,
    -- About so many bytes in a copy for another device.
    size INTEGER NOT NULL DEFAULT 0
  ) STRICT;
  CREATE TABLE IF NOT EXISTS paragraphs (
    id INTEGER PRIMARY KEY,
    text_id INTEGER NOT NULL,
    seconds REAL NOT NULL,
    text TEXT NOT NULL,
    lines TEXT NOT NULL
  ) STRICT;
  CREATE INDEX IF NOT EXISTS paragraphs_of_text ON paragraphs (text_id);
`
/** So many texts are written before something else gets a turn. */
const AT_ONCE = 5

interface Lettered {
  id: number
  text: string
}

/** Opens the file of the texts when it is needed, and repairs what is damaged in it. */
export abstract class OpenTexts {
  private database: ReturnType<TextFile['open']> | undefined
  /** The indexes are being made again, so not everything is found. */
  private repairing: Promise<void> | undefined

  constructor(private readonly file: TextFile) {}

  /** Opened only when it is needed, so that it cannot slow the start down. */
  protected get open(): Database {
    if (this.database) return this.database
    try {
      return this.prepare()
    } catch (error) {
      this.close()
      if (!isDamage(error)) throw error
      this.startAgain()
      return this.prepare()
    }
  }

  private prepare(): Database {
    const database = this.file.open()
    this.database = database
    database.exec('PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL')
    database.exec(TABLES + DESCRIPTIONS)
    try {
      createIndexes(database)
      if (!areWhole(database)) this.repair()
    } catch (error) {
      if (!isDamage(error)) throw error
      this.repair()
    }
    // A file that nothing can repair was begun again.
    return this.database ?? this.prepare()
  }

  close(): void {
    const { database } = this
    this.database = undefined
    try {
      database?.close()
    } catch {
      // There is nothing left to close in a damaged one.
    }
  }

  /** Deletes all of them, and the room that they took up. */
  startAgain(): void {
    this.close()
    this.file.remove()
  }

  /** Changes the texts and their indexes together, or neither. */
  protected safely(work: (database: Database) => void): void {
    const run = () => {
      const database = this.open
      database.transaction(() => work(database))()
    }
    try {
      run()
    } catch (error) {
      if (!isDamage(error)) throw error
      this.repair()
      run()
    }
  }

  /** Reads something. If an index is damaged, nothing is found until it is made again. */
  protected repaired<T>(read: () => T): T | undefined {
    try {
      return read()
    } catch (error) {
      if (!isDamage(error)) throw error
      this.repair()
      return undefined
    }
  }

  /** Makes the indexes again from the texts, a few at a time. A file that cannot be read is given up. */
  private repair(): void {
    const { database } = this
    if (!database || this.repairing) return
    try {
      dropIndexes(database)
      createIndexes(database)
    } catch (error) {
      if (!isDamage(error)) throw error
      return this.startAgain()
    }
    this.repairing = this.fillIndex(database).finally(() => (this.repairing = undefined))
  }

  private async fillIndex(database: Database): Promise<void> {
    const idsOf = (table: string) =>
      database.prepare(`SELECT id FROM ${table} ORDER BY id`).pluck().all() as number[]
    const paragraphs = database.prepare(
      'SELECT id, text FROM paragraphs WHERE text_id = ? ORDER BY id',
    )
    const below = database.prepare('SELECT id, text FROM descriptions WHERE id = ?')
    const texts = [
      ...idsOf('texts').map(
        (id) => () => addToIndex(database, SAID, paragraphs.all(id) as Lettered[]),
      ),
      ...idsOf("descriptions WHERE text <> ''").map(
        (id) => () => addToIndex(database, BELOW, lettersBelow(below.all(id) as Lettered[])),
      ),
    ]
    try {
      while (texts.length > 0) {
        await new Promise((done) => setTimeout(done, 0))
        if (this.database !== database) return
        database.transaction(() => texts.splice(0, AT_ONCE).forEach((add) => add()))()
      }
    } catch (error) {
      // On a full drive, the next start goes on with it.
      if (this.database === database && isDamage(error)) this.startAgain()
    }
  }

  /** For tests, and for a copy that has to be complete. */
  async whenRepaired(): Promise<void> {
    await this.repairing
  }
}

const isDamage = (error: unknown): boolean =>
  /malformed|corrupt|not a database|no such table/i.test(
    error instanceof Error ? error.message : String(error),
  )
