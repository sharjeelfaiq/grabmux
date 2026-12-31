import { INTO_NEXT, plain, wantedIn } from '@shared/facts/search/find-words'
import { joined } from '@shared/facts/search/joined'
import type { Database } from './database'

interface Index {
  name: 'words' | 'words_below'
  /** Its parts of three letters, one by one. */
  parts: string
  /** The rows that it knows. */
  of: string
  /** Whether it knows the order of the parts, and so whole words. */
  detail: 'none' | 'full'
}
/** What is said. It knows only in which paragraphs three letters stand together, which takes the least room. */
export const SAID: Index = { name: 'words', parts: 'word_parts', of: 'paragraphs', detail: 'none' }
/** A description is as long as many paragraphs, so it has nearly all parts of nearly every word. */
export const BELOW: Index = {
  ...{ name: 'words_below', parts: 'parts_below', detail: 'full' },
  of: "descriptions WHERE text <> ''",
}
const ALL = [SAID, BELOW]

/** One letter of the alphabet stands in too many parts to look for all of them. */
const MOST_PARTS = 1000

const quoted = (letters: string) => `"${letters.replaceAll('"', '""')}"`

export const createIndexes = (database: Database): void =>
  ALL.forEach(({ name, parts, detail }) =>
    database.exec(`
      CREATE VIRTUAL TABLE IF NOT EXISTS ${name} USING fts5(
        letters, content = '', contentless_delete = 1, detail = ${detail},
        tokenize = 'trigram case_sensitive 1'
      );
      CREATE VIRTUAL TABLE IF NOT EXISTS ${parts} USING fts5vocab('${name}', 'row');
    `),
  )

export const dropIndexes = (database: Database): void =>
  ALL.forEach(({ name, parts }) =>
    database.exec(`DROP TABLE IF EXISTS ${parts}; DROP TABLE IF EXISTS ${name}`),
  )

/** Whether they know as many rows as there are, and have words. */
export function areWhole(database: Database): boolean {
  const count = (from: string) => database.prepare(`SELECT count(*) FROM ${from}`).pluck().get()
  return ALL.every(({ name, parts, of }) => {
    const rows = count(of)
    if (rows !== count(`${name}_docsize`)) return false
    return rows === 0 || count(`(SELECT 1 FROM ${parts} LIMIT 1)`) === 1
  })
}

/** The paragraphs of one text, in their order. */
export function addToIndex(
  database: Database,
  { name }: Index,
  rows: readonly { id: number | bigint; text: string }[],
): void {
  const add = database.prepare(`INSERT INTO ${name} (rowid, letters) VALUES (?, ?)`)
  rows.forEach(({ id, text }, index) => {
    const next = rows[index + 1]?.text.slice(0, INTO_NEXT)
    const letters = plain(next === undefined ? text : joined(text, next))
    // With spaces behind it, also the last letter begins a part.
    add.run(id, `${letters}  `)
  })
}

/** The rows are those that this question finds. */
export const takeFromIndex = (database: Database, { name }: Index, rows: string, id: unknown) =>
  database.prepare(`DELETE FROM ${name} WHERE rowid IN (${rows})`).run(id)

/** What to ask the index for. Nothing if no text can have the words, or nearly every text has them. */
export function partsOf(
  database: Database,
  { parts: table, detail }: Index,
  words: string,
): string | undefined {
  const parts = wantedIn(words).map((word) => {
    const letters = [...word]
    if (letters.length >= 3) {
      if (detail === 'full') return quoted(word)
      const all = letters.slice(2).map((_, at) => letters.slice(at, at + 3).join(''))
      return [...new Set(all)].map(quoted).join(' AND ')
    }
    // A short word is the beginning of longer parts.
    const behind = String.fromCodePoint(letters.at(-1)!.codePointAt(0)! + 1)
    const longer = database
      .prepare(`SELECT term FROM ${table} WHERE term >= ? AND term < ? LIMIT ${MOST_PARTS}`)
      .pluck()
      .all(word, letters.slice(0, -1).join('') + behind) as string[]
    if (longer.length === MOST_PARTS) return ''
    return longer.length > 0 ? `(${longer.map(quoted).join(' OR ')})` : undefined
  })
  if (parts.includes(undefined)) return undefined
  return parts.filter(Boolean).join(' AND ') || undefined
}
