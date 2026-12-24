/** The part of a SQLite library that Grabmux uses. The names are those of better-sqlite3. */
export interface Statement {
  run(...values: unknown[]): { lastInsertRowid: number | bigint }
  get(...values: unknown[]): unknown
  all(...values: unknown[]): unknown[]
  /** Answers with the first column alone instead of the row. */
  pluck(): Statement
}

export interface Database {
  prepare(sql: string): Statement
  readonly exec: (sql: string) => unknown
  transaction(work: () => void): () => void
}
