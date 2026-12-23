import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Database } from 'better-sqlite3'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { HistoryStore } from '../../src/main/database/history'
import { migrations } from '../../src/main/database/migrations'
import { openDatabase } from '../../src/main/database/open-database'
import { SettingsStore } from '../../src/main/database/settings'
import { UnfinishedStore } from '../../src/main/database/unfinished'
import { QueueStore } from '../../src/main/queue/queue-store'

let dir: string
let file: string
const open: Database[] = []
const start = (...args: Parameters<typeof openDatabase>) => {
  const database = openDatabase(...args)
  open.push(database)
  return database
}

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'grabmux-db-'))
  file = join(dir, 'data', 'grabmux.db')
})
afterEach(() => {
  for (const database of open.splice(0)) database.close()
  rmSync(dir, { recursive: true, force: true })
})

const tables = (database: Database) =>
  database
    .prepare("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name")
    .pluck()
    .all()
const version = (database: Database) => database.pragma('user_version', { simple: true })
const next = (sql: string) => [...migrations, { version: migrations.at(-1)!.version + 1, sql }]

describe('openDatabase', () => {
  it('creates a new database with every table', () => {
    const database = start(file)
    expect(tables(database)).toEqual([
      'downloads',
      'queue_items',
      'settings',
      'unfinished_downloads',
    ])
    expect(version(database)).toBe(migrations.at(-1)?.version)
  })

  it('keeps data between starts', () => {
    const first = start(file)
    first.prepare('INSERT INTO settings VALUES (?, ?)').run('a', '1')
    first.close()
    expect(start(file).prepare('SELECT value FROM settings').pluck().get()).toBe('1')
  })

  it('upgrades an older database and keeps its data', () => {
    const old = start(file)
    old.prepare('INSERT INTO settings VALUES (?, ?)').run('a', '1')
    old.close()
    const upgraded = start(file, next('ALTER TABLE downloads ADD COLUMN size INTEGER;'))
    expect(version(upgraded)).toBe(migrations.length + 1)
    expect(upgraded.prepare('SELECT value FROM settings').pluck().get()).toBe('1')
    expect(upgraded.prepare('SELECT size FROM downloads').all()).toEqual([])
  })

  it('upgrades the database of version 1.0.0 and keeps its settings', () => {
    // Version 1.0.0 had only the first migration.
    const old = start(file, migrations.slice(0, 1))
    const settings = {
      saveFolder: 'D:\\Videos',
      defaultQuality: { kind: 'resolution', resolution: 1080 },
      noticeRead: true,
    } as const
    new SettingsStore(old, 'C:\\Default').set(settings)
    old.close()
    const upgraded = start(file)
    expect(version(upgraded)).toBe(migrations.at(-1)?.version)
    expect(new SettingsStore(upgraded, 'C:\\Default').get()).toEqual(settings)
    expect(new HistoryStore(upgraded).list()).toEqual([])
    expect(new QueueStore(upgraded).list()).toEqual([])
    expect(new UnfinishedStore(upgraded).list()).toEqual([])
  })

  it('leaves the old data untouched when an upgrade fails', () => {
    const old = start(file)
    old.prepare('INSERT INTO settings VALUES (?, ?)').run('a', '1')
    old.close()
    expect(() => start(file, next('DELETE FROM settings; DROP TABLE missing;'))).toThrow('missing')
    const again = start(file)
    expect(version(again)).toBe(migrations.length)
    expect(again.prepare('SELECT value FROM settings').pluck().get()).toBe('1')
  })

  it('refuses a database from a newer version of the app', () => {
    start(file, next('SELECT 1;')).close()
    expect(() => start(file)).toThrow('newer version')
  })
})

it('numbers the migrations in order', () => {
  expect(migrations.map((migration) => migration.version)).toEqual(migrations.map((_, i) => i + 1))
})
