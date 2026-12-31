import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Database } from 'better-sqlite3'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { USUAL_SPONSORS } from '@shared/facts/parts/sponsors'
import { HistoryStore } from '@shared/backend/database/history'
import { migrations } from '@shared/backend/database/migrations'
import { openDatabase } from '../../../src/main/database/open-database'
import { FIRST_PRESETS } from '@shared/facts/video/preset'
import { SettingsStore } from '@shared/backend/database/settings'
import { UnfinishedStore } from '@shared/backend/database/unfinished'
import { QueueStore } from '@shared/backend/queue/queue-store'
import { USUAL_NAMING } from '@shared/facts/files/naming'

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
      'collections',
      'downloads',
      'failed_downloads',
      'followed_days',
      'kept_lists',
      'paired_devices',
      'pictures',
      'queue_groups',
      'queue_items',
      'remembered_videos',
      'settings',
      'sqlite_sequence',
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
    expect(new SettingsStore(upgraded, 'C:\\Default').get()).toEqual({
      ...settings,
      defaultContainer: 'mp4',
      theme: 'system',
      wallpaperColours: false,
      notifications: true,
      sounds: true,
      notificationSound: 'two-lines',
      statusBar: true,
      sharePanel: true,
      copiedLinks: 'fill',
      onlyFreeConnection: false,
      proxy: 'system',
      onlyIPv4: false,
      severalPieces: true,
      untestedSites: true,
      presets: [...FIRST_PRESETS],
      defaultPreset: null,
      speedLimit: null,
      fileDetails: true,
      chapters: true,
      soundCover: 'whole',
      videoCover: false,
      subtitleLanguages: [],
      subtitleFormat: 'srt',
      embedSubtitles: false,
      keepTexts: true,
      ...USUAL_NAMING,
      storyNoticeRead: false,
      aiApps: false,
      aiSavedVideos: false,
      showSubtitles: false,
      watchLanguage: null,
      subtitleSize: 'normal',
      renewsItself: false,
      renewalOffered: false,
      hiddenNoticeRead: false,
      windowZoom: 0,
      whenClosed: 'ask',
      ...USUAL_SPONSORS,
    })
    expect(new HistoryStore(upgraded).list()).toEqual([])
    expect(new QueueStore(upgraded).list()).toEqual([])
    expect(new UnfinishedStore(upgraded).list()).toEqual([])
  })

  it('takes nothing as restored or backed up that was saved before it could be', () => {
    const old = start(file, migrations.slice(0, 21))
    old.exec(`INSERT INTO downloads (video_id, title, quality, file_path, finished_at, is_copied)
      VALUES ('x', 'Title', '{"kind":"best"}', 'C:\\a', '2026-12-22T10:00:00.000Z', 1)`)
    old.close()
    const [video] = new HistoryStore(start(file)).list()
    expect(video).toMatchObject({ isCopied: true, isBackedUp: false, file: 'C:\\a' })
    expect(video!.savedAt).toBe(Date.parse('2026-12-22T10:00:00.000Z'))
  })

  it('marks what was saved before there was a choice of format as MKV', () => {
    const old = start(file, migrations.slice(0, 4))
    const best = { kind: 'best' } as const
    const resolution = { kind: 'resolution', resolution: 720 } as const
    const audio = { kind: 'audio' } as const
    const addSaved = old.prepare(
      `INSERT INTO downloads (video_id, title, quality, file_path, finished_at)
       VALUES ('x', 'Title', ?, 'C:\\a', '2026-12-22T10:00:00.000Z')`,
    )
    for (const quality of [best, resolution, audio]) addSaved.run(JSON.stringify(quality))
    old
      .prepare(
        `INSERT INTO queue_items (position, video_id, title, quality, added_at)
         VALUES (1, 'x', 'Title', ?, '2026-12-22T10:00:00.000Z')`,
      )
      .run(JSON.stringify(best))
    const partial = { videoId: 'x', title: 'Title', folder: 'C:\\b' }
    new UnfinishedStore(old).save({ ...partial, quality: resolution })
    old.close()

    const upgraded = start(file)
    const qualities = new HistoryStore(upgraded).list().map(({ quality }) => quality)
    expect(qualities).toHaveLength(3)
    expect(qualities).toEqual(
      expect.arrayContaining([
        { ...best, container: 'mkv' },
        { ...resolution, container: 'mkv' },
        audio,
      ]),
    )
    expect(new QueueStore(upgraded).list()[0]?.quality).toEqual({ ...best, container: 'mkv' })
    // Found by the choice that the window sends, so the download goes on from its files.
    const unfinished = new UnfinishedStore(upgraded)
    expect(unfinished.find('x', { ...resolution, container: 'mkv' })?.folder).toBe('C:\\b')
    expect(unfinished.find('x', { ...resolution, container: 'mp4' })).toBeUndefined()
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
