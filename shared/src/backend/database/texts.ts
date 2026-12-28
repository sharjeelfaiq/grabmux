import { z } from 'zod'
import { subtitleTrackSchema, type SubtitleTrack } from '@shared/facts/text/subtitles'
import { INTO_NEXT } from '@shared/facts/search/find-words'
import { linesText, readLines, type TimedParagraph } from '@shared/backend/text/paragraphs'
import type { Database } from './database'
import { addToIndex, createIndex, dropIndex, isWhole, partsOf, takeFromIndex } from './text-index'

/** What is said in one saved video. */
export interface KeptText {
  title: string
  /** The languages that the video has, and the one of this text. */
  tracks: SubtitleTrack[]
  track: SubtitleTrack
  paragraphs: TimedParagraph[]
}

/** A paragraph that may have the wanted words, with the beginning of the next one. */
export interface TextRow {
  videoId: string
  isAutomatic: boolean
  paragraph: TimedParagraph
  next: string
}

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
const PAGE = 300
/** A phone has to hold the whole copy in its memory. */
const MOST_IN_COPY = 24 * 1024 * 1024
/** So many texts are written before something else gets a turn. */
const AT_ONCE = 5

const textRow = z.object({
  id: z.number(),
  title: z.string(),
  track: z.string().transform((text) => subtitleTrackSchema.parse(JSON.parse(text))),
  tracks: z.string().transform((text) => z.array(subtitleTrackSchema).parse(JSON.parse(text))),
})
interface ParagraphRow {
  id: number
  seconds: number
  text: string
  lines: string
}

const paragraphOf = ({ seconds, text, lines }: Omit<ParagraphRow, 'id'>): TimedParagraph => ({
  seconds,
  text,
  lines: readLines(lines),
})

/**
 * What is said in the saved videos. It has a file of its own: the settings and the history are checked at
 * each start and copied each week, and these texts can be loaded again.
 */
export class TextStore {
  private database: ReturnType<TextFile['open']> | undefined
  /** The index is being made again, so not everything is found. */
  private repairing: Promise<void> | undefined

  constructor(private readonly file: TextFile) {}

  /** Opened only when it is needed, so that it cannot slow the start down. */
  private get open(): Database {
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
    database.exec(TABLES)
    try {
      createIndex(database)
      if (!isWhole(database)) this.repair()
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

  /** The videos whose text is here, or that have none. */
  known(): Set<string> {
    return new Set(this.open.prepare('SELECT video_id FROM texts').pluck().all() as string[])
  }

  /** How many videos have a text here, and how much room all of it takes up. */
  size(): { videos: number; bytes: number } {
    const read = (sql: string) => this.open.prepare(sql).pluck().get() as number
    const videos = read('SELECT count(*) FROM texts WHERE track IS NOT NULL')
    const pages = read('PRAGMA page_count') - read('PRAGMA freelist_count')
    return { videos, bytes: videos === 0 ? 0 : pages * read('PRAGMA page_size') }
  }

  get(videoId: string): KeptText | undefined {
    const row = textRow.safeParse(
      this.open.prepare('SELECT * FROM texts WHERE video_id = ?').get(videoId),
    )
    if (!row.success) return undefined
    const { id, ...text } = row.data
    const rows = this.open
      .prepare('SELECT * FROM paragraphs WHERE text_id = ? ORDER BY id')
      .all(id) as ParagraphRow[]
    return { ...text, paragraphs: rows.map(paragraphOf) }
  }

  /** Takes the place of what is known about this video. Without a text, it has no subtitles. */
  put(videoId: string, text?: KeptText): void {
    this.safely((database) => {
      this.removeOne(database, videoId)
      const { lastInsertRowid } = database
        .prepare('INSERT INTO texts (video_id, title, track, tracks) VALUES (?, ?, ?, ?)')
        .run(
          ...[videoId, text?.title ?? '', text ? JSON.stringify(text.track) : null],
          JSON.stringify(text?.tracks ?? []),
        )
      const add = database.prepare(
        'INSERT INTO paragraphs (text_id, seconds, text, lines) VALUES (?, ?, ?, ?)',
      )
      const paragraphs = text?.paragraphs ?? []
      const rows = paragraphs.map((one) => ({
        id: add.run(lastInsertRowid, one.seconds, one.text, linesText(one.lines)).lastInsertRowid,
        text: one.text,
      }))
      addToIndex(database, rows)
      database
        .prepare(
          `UPDATE texts SET size = 200 + (
             SELECT coalesce(sum(length(CAST(text AS BLOB)) + length(lines) + 20), 0)
             FROM paragraphs WHERE text_id = texts.id
           ) WHERE id = ?`,
        )
        .run(lastInsertRowid)
    })
  }

  /** Those that a copy for another device can take along: the newest, up to so many bytes. */
  forCopy(): { videoIds: string[]; bytes: number } {
    const rows = this.open
      .prepare('SELECT video_id, size FROM texts WHERE track IS NOT NULL ORDER BY id DESC')
      .all() as { video_id: string; size: number }[]
    const videoIds: string[] = []
    let bytes = 0
    for (const { video_id: videoId, size } of rows) {
      if (bytes + size > MOST_IN_COPY) break
      bytes += size
      videoIds.push(videoId)
    }
    return { videoIds, bytes }
  }

  /** Lets go of the videos that are not wanted any more. */
  keepOnly(isWanted: (videoId: string) => boolean): void {
    const gone = [...this.known()].filter((videoId) => !isWanted(videoId))
    if (gone.length > 0) {
      this.safely((database) => gone.forEach((videoId) => this.removeOne(database, videoId)))
    }
  }

  private removeOne(database: Database, videoId: string): void {
    const id = database.prepare('SELECT id FROM texts WHERE video_id = ?').pluck().get(videoId)
    if (id === undefined) return
    takeFromIndex(database, id)
    database.prepare('DELETE FROM paragraphs WHERE text_id = ?').run(id)
    database.prepare('DELETE FROM texts WHERE id = ?').run(id)
  }

  /** The paragraphs that may have all of these words, those of the video that was saved last first. */
  *find(words: string): Generator<TextRow> {
    const where = this.repaired(() => partsOf(this.open, words))
    if (where === undefined) return
    let before = Number.MAX_SAFE_INTEGER
    for (;;) {
      const rows = this.repaired(
        () =>
          this.open
            .prepare(
              `SELECT p.id, p.seconds, p.text, p.lines, t.video_id AS videoId, t.track,
                 substr(n.text, 1, ${INTO_NEXT}) AS next
               FROM words JOIN paragraphs p ON p.id = words.rowid JOIN texts t ON t.id = p.text_id
               LEFT JOIN paragraphs n ON n.id = p.id + 1 AND n.text_id = p.text_id
               WHERE words MATCH ? AND words.rowid < ? ORDER BY words.rowid DESC LIMIT ${PAGE}`,
            )
            .all(where, before) as (ParagraphRow & {
            videoId: string
            track: string
            next: string | null
          })[],
      )
      for (const { id, videoId, track, next, ...row } of rows ?? []) {
        before = id
        const { isAutomatic } = subtitleTrackSchema.parse(JSON.parse(track))
        yield { videoId, isAutomatic, paragraph: paragraphOf(row), next: next ?? '' }
      }
      if (!rows || rows.length < PAGE) return
    }
  }

  /** Changes the texts and the index together, or neither. */
  private safely(work: (database: Database) => void): void {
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

  /** Reads something. If the index is damaged, nothing is found until it is made again. */
  private repaired<T>(read: () => T): T | undefined {
    try {
      return read()
    } catch (error) {
      if (!isDamage(error)) throw error
      this.repair()
      return undefined
    }
  }

  /** Makes the index again from the texts, a few at a time. A file that cannot be read is given up. */
  private repair(): void {
    const { database } = this
    if (!database || this.repairing) return
    try {
      dropIndex(database)
      createIndex(database)
    } catch (error) {
      if (!isDamage(error)) throw error
      return this.startAgain()
    }
    this.repairing = this.fillIndex(database).finally(() => (this.repairing = undefined))
  }

  private async fillIndex(database: Database): Promise<void> {
    const ids = database.prepare('SELECT id FROM texts ORDER BY id').pluck().all() as number[]
    const read = database.prepare('SELECT id, text FROM paragraphs WHERE text_id = ? ORDER BY id')
    try {
      while (ids.length > 0) {
        await new Promise((done) => setTimeout(done, 0))
        if (this.database !== database) return
        database.transaction(() => {
          for (const id of ids.splice(0, AT_ONCE)) {
            addToIndex(database, read.all(id) as { id: number; text: string }[])
          }
        })()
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
