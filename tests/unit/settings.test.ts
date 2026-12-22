import type { Database } from 'better-sqlite3'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { openDatabase } from '../../src/main/database/open-database'
import { SettingsStore } from '../../src/main/database/settings'

let database: Database
beforeEach(() => {
  database = openDatabase(':memory:')
})
afterEach(() => database.close())

it('starts with defaults and remembers changes', () => {
  const store = new SettingsStore(database)
  expect(store.get()).toEqual({ saveFolder: null, defaultQuality: { kind: 'best' } })
  store.set({ saveFolder: 'D:\\Videos' })
  store.set({ defaultQuality: { kind: 'resolution', resolution: 720 } })
  expect(new SettingsStore(database).get()).toEqual({
    saveFolder: 'D:\\Videos',
    defaultQuality: { kind: 'resolution', resolution: 720 },
  })
})

it('uses the default for a damaged value', () => {
  const save = database.prepare('INSERT INTO settings VALUES (?, ?)')
  save.run('defaultQuality', '{"kind":"worst"}')
  save.run('saveFolder', 'not json')
  save.run('old', '1')
  expect(new SettingsStore(database).get()).toEqual({
    saveFolder: null,
    defaultQuality: { kind: 'best' },
  })
})
