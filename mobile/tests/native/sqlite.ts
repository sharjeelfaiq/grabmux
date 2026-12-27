import { mkdirSync, rmSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { DatabaseSync, type SQLInputValue } from 'node:sqlite'

// Expo's database with Node's own SQLite behind it, for tests on this computer.

type Values = SQLInputValue[] | Record<string, SQLInputValue>

const open = new Set<FakeDatabase>()

class FakeDatabase {
  private readonly database: DatabaseSync
  constructor(file: string) {
    if (file !== ':memory:') mkdirSync(dirname(file), { recursive: true })
    this.database = new DatabaseSync(file)
    open.add(this)
  }
  private ask<T>(sql: string, values: Values, how: 'run' | 'get' | 'all'): T {
    const statement = this.database.prepare(sql)
    return (Array.isArray(values) ? statement[how](...values) : statement[how](values)) as T
  }
  execSync(sql: string) {
    this.database.exec(sql)
  }
  runSync(sql: string, values: Values) {
    const { lastInsertRowid, changes } = this.ask<ReturnType<never>>(sql, values, 'run') as {
      lastInsertRowid: number
      changes: number
    }
    return { lastInsertRowId: Number(lastInsertRowid), changes }
  }
  getFirstSync(sql: string, values: Values) {
    return this.ask<unknown>(sql, values, 'get') ?? null
  }
  getAllSync(sql: string, values: Values) {
    return this.ask<unknown[]>(sql, values, 'all')
  }
  withTransactionSync(work: () => void) {
    this.database.exec('BEGIN')
    try {
      work()
      this.database.exec('COMMIT')
    } catch (error) {
      this.database.exec('ROLLBACK')
      throw error
    }
  }
  closeSync() {
    open.delete(this)
    this.database.close()
  }
}

/** For the end of a test. Windows does not delete a file that is still open. */
export const closeAll = () => open.forEach((database) => database.closeSync())

export const openDatabaseSync = (name: string, _options?: object, folder = '') =>
  new FakeDatabase(name === ':memory:' ? name : join(folder, name))

/** Like Expo's, it fails when there is no such file. */
export const deleteDatabaseSync = (name: string, folder = '') => rmSync(join(folder, name))
