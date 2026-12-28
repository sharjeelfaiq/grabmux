import { INTO_NEXT, plain, wantedIn } from '@shared/facts/search/find-words'
import { joined } from '@shared/facts/search/joined'
import type { Database } from './database'

/** It knows only in which paragraphs three letters stand together, which takes the least room. */
const TABLES = `
  CREATE VIRTUAL TABLE IF NOT EXISTS words USING fts5(
    letters, content = '', contentless_delete = 1, detail = none, tokenize = 'trigram case_sensitive 1'
  );
  CREATE VIRTUAL TABLE IF NOT EXISTS word_parts USING fts5vocab('words', 'row');
`
/** One letter of the alphabet stands in too many parts to look for all of them. */
const MOST_PARTS = 1000

const quoted = (letters: string) => `"${letters.replaceAll('"', '""')}"`

export const createIndex = (database: Database) => database.exec(TABLES)

export const dropIndex = (database: Database) =>
  database.exec('DROP TABLE IF EXISTS word_parts; DROP TABLE IF EXISTS words')

/** Whether it knows as many paragraphs as there are, and has words. */
export function isWhole(database: Database): boolean {
  const count = (from: string) => database.prepare(`SELECT count(*) FROM ${from}`).pluck().get()
  const paragraphs = count('paragraphs')
  if (paragraphs !== count('words_docsize')) return false
  return paragraphs === 0 || count('(SELECT 1 FROM word_parts LIMIT 1)') === 1
}

/** The paragraphs of one text, in their order. */
export function addToIndex(
  database: Database,
  rows: readonly { id: number | bigint; text: string }[],
): void {
  const add = database.prepare('INSERT INTO words (rowid, letters) VALUES (?, ?)')
  rows.forEach(({ id, text }, index) => {
    const next = rows[index + 1]?.text.slice(0, INTO_NEXT)
    const letters = plain(next === undefined ? text : joined(text, next))
    // With spaces behind it, also the last letter begins a part.
    add.run(id, `${letters}  `)
  })
}

export const takeFromIndex = (database: Database, textId: unknown) =>
  database
    .prepare('DELETE FROM words WHERE rowid IN (SELECT id FROM paragraphs WHERE text_id = ?)')
    .run(textId)

/** What to ask the index for. Nothing if no text can have the words, or nearly every text has them. */
export function partsOf(database: Database, words: string): string | undefined {
  const parts = wantedIn(words).map((word) => {
    const letters = [...word]
    if (letters.length >= 3) {
      const all = letters.slice(2).map((_, at) => letters.slice(at, at + 3).join(''))
      return [...new Set(all)].map(quoted).join(' AND ')
    }
    // A short word is the beginning of longer parts.
    const behind = String.fromCodePoint(letters.at(-1)!.codePointAt(0)! + 1)
    const longer = database
      .prepare(`SELECT term FROM word_parts WHERE term >= ? AND term < ? LIMIT ${MOST_PARTS}`)
      .pluck()
      .all(word, letters.slice(0, -1).join('') + behind) as string[]
    if (longer.length === MOST_PARTS) return ''
    return longer.length > 0 ? `(${longer.map(quoted).join(' OR ')})` : undefined
  })
  if (parts.includes(undefined)) return undefined
  return parts.filter(Boolean).join(' AND ') || undefined
}
