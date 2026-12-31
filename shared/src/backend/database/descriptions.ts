import { oneLine } from '@shared/facts/search/joined'
import type { Database } from './database'
import { addToIndex, BELOW, partsOf, takeFromIndex } from './text-index'

/** The words that stand below a saved video on its site. */
export interface DescriptionRow {
  videoId: string
  text: string
}

/** Without a text, the site has none. Then nobody has to ask it again. */
export const DESCRIPTIONS = `
  CREATE TABLE IF NOT EXISTS descriptions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    video_id TEXT NOT NULL UNIQUE,
    text TEXT NOT NULL,
    -- About so many bytes in a copy for another device.
    size INTEGER NOT NULL
  ) STRICT;
`
/** Each of them can be long. */
const PAGE = 30

/** Lines make no difference to a search. */
export const lettersBelow = <T extends { text: string }>(rows: readonly T[]): T[] =>
  rows.map((row) => ({ ...row, text: oneLine(row.text) }))

export const descriptionOf = (database: Database, videoId: string): string | undefined =>
  database.prepare('SELECT text FROM descriptions WHERE video_id = ?').pluck().get(videoId) as
    string | undefined

/** Takes the place of the one that is known. */
export function putDescription(database: Database, videoId: string, text: string): void {
  removeDescription(database, videoId)
  const { lastInsertRowid: id } = database
    .prepare(
      `INSERT INTO descriptions (video_id, text, size)
       VALUES (?, ?, length(CAST(? AS BLOB)) + 100)`,
    )
    .run(videoId, text, text)
  if (text) addToIndex(database, BELOW, lettersBelow([{ id, text }]))
}

export function removeDescription(database: Database, videoId: string): void {
  takeFromIndex(database, BELOW, 'SELECT id FROM descriptions WHERE video_id = ?', videoId)
  database.prepare('DELETE FROM descriptions WHERE video_id = ?').run(videoId)
}

/** Those with all of these words, a page at a time and those that were saved last first. */
export function descriptionsWith(database: Database, words: string) {
  const where = partsOf(database, BELOW, words)
  return (before: number) =>
    where === undefined
      ? []
      : (database
          .prepare(
            `SELECT d.id, d.video_id AS videoId, d.text
             FROM words_below JOIN descriptions d ON d.id = words_below.rowid
             WHERE words_below MATCH ? AND words_below.rowid < ?
             ORDER BY words_below.rowid DESC LIMIT ${PAGE}`,
          )
          .all(where, before) as (DescriptionRow & { id: number })[])
}
