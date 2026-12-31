import { z } from 'zod'
import { subtitleTrackSchema, type SubtitleTrack } from '@shared/facts/text/subtitles'
import { INTO_NEXT } from '@shared/facts/search/find-words'
import { linesText, readLines, type TimedParagraph } from '@shared/backend/text/paragraphs'
import type { Database } from './database'
import {
  descriptionOf,
  descriptionsWith,
  putDescription,
  removeDescription,
  type DescriptionRow,
} from './descriptions'
import { OpenTexts } from './text-file'
import { addToIndex, partsOf, SAID, takeFromIndex } from './text-index'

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

const PAGE = 300
/** A phone has to hold the whole copy in its memory. */
const MOST_IN_COPY = 24 * 1024 * 1024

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
 * What is said in the saved videos, and the words below them. It has a file of its own: the settings and the
 * history are checked at each start and copied each week, and these texts can be loaded again.
 */
export class TextStore extends OpenTexts {
  /** The videos whose text is here, or that have none. */
  known(): Set<string> {
    return new Set(this.open.prepare('SELECT video_id FROM texts').pluck().all() as string[])
  }

  /** How many videos have a text here, and how much room all of it takes up. */
  size(): { videos: number; bytes: number } {
    const read = (sql: string) => this.open.prepare(sql).pluck().get() as number
    const videos = read(
      `SELECT count(*) FROM (SELECT video_id FROM texts WHERE track IS NOT NULL
       UNION SELECT video_id FROM descriptions WHERE text <> '')`,
    )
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
      addToIndex(database, SAID, rows)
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

  /** The words below this video. Without any it is '', and undefined if nobody has looked yet. */
  description(videoId: string): string | undefined {
    return descriptionOf(this.open, videoId)
  }

  putDescription(videoId: string, text: string): void {
    this.safely((database) => putDescription(database, videoId, text))
  }

  /** The videos whose words are here, or that have none. */
  described(): Set<string> {
    return new Set(this.open.prepare('SELECT video_id FROM descriptions').pluck().all() as string[])
  }

  /**
   * Those that a copy for another device can take along: the newest, up to so many bytes. The words below the
   * videos come first, because they are short and may be gone from their site.
   */
  forCopy(): { described: string[]; said: string[]; videos: number; bytes: number } {
    let bytes = 0
    const newest = (from: string): string[] => {
      const rows = this.open
        .prepare(`SELECT video_id, size FROM ${from} ORDER BY id DESC`)
        .all() as { video_id: string; size: number }[]
      const end = rows.findIndex(({ size }) => (bytes += size) > MOST_IN_COPY)
      if (end !== -1) bytes -= rows[end]!.size
      return (end === -1 ? rows : rows.slice(0, end)).map(({ video_id: videoId }) => videoId)
    }
    const described = newest("descriptions WHERE text <> ''")
    const said = newest('texts WHERE track IS NOT NULL')
    return { described, said, videos: new Set([...described, ...said]).size, bytes }
  }

  /** Lets go of the videos that are not wanted any more. */
  keepOnly(isWanted: (videoId: string) => boolean): void {
    const known = new Set([...this.known(), ...this.described()])
    const gone = [...known].filter((videoId) => !isWanted(videoId))
    if (gone.length === 0) return
    this.safely((database) =>
      gone.forEach((videoId) => {
        this.removeOne(database, videoId)
        removeDescription(database, videoId)
      }),
    )
  }

  private removeOne(database: Database, videoId: string): void {
    const id = database.prepare('SELECT id FROM texts WHERE video_id = ?').pluck().get(videoId)
    if (id === undefined) return
    takeFromIndex(database, SAID, 'SELECT id FROM paragraphs WHERE text_id = ?', id)
    database.prepare('DELETE FROM paragraphs WHERE text_id = ?').run(id)
    database.prepare('DELETE FROM texts WHERE id = ?').run(id)
  }

  /** The paragraphs that may have all of these words, those of the video that was saved last first. */
  *find(words: string): Generator<TextRow> {
    const where = this.repaired(() => partsOf(this.open, SAID, words))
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

  /** The words below videos that have all of these, those of the video that was saved last first. */
  *findBelow(words: string): Generator<DescriptionRow> {
    const read = this.repaired(() => descriptionsWith(this.open, words))
    let before = Number.MAX_SAFE_INTEGER
    for (;;) {
      const rows = read && this.repaired(() => read(before))
      if (!rows?.length) return
      yield* rows
      before = rows.at(-1)!.id
    }
  }
}
