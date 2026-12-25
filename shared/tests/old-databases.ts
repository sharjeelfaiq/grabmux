import { execFileSync } from 'node:child_process'
import type { Database } from '../src/backend/database/database'
import { HistoryStore } from '../src/backend/database/history'
import type { Migration } from '../src/backend/database/migrations'
import { SettingsStore } from '../src/backend/database/settings'
import { UnfinishedStore } from '../src/backend/database/unfinished'
import { QueueStore } from '../src/backend/queue/queue-store'
import type { QualityChoice } from '../src/quality'

// Databases as each published version made them, with made-up content. The versions come from the
// tags in Git, so a new one is tested as soon as it has its tag. The tests of both apps use this.

const git = (...args: string[]) => execFileSync('git', args, { encoding: 'utf8', stdio: 'pipe' })

export interface PublishedVersion {
  tag: string
  /** As they were in that version, read from Git. */
  migrations: Migration[]
}

/** Empty for a copy of the code without tags, but never on GitHub. */
export function publishedVersions(): PublishedVersion[] {
  const tags = git('tag', '--list')
    .split(/\r?\n/)
    .filter((tag) => /^(android-)?\d+\.\d+\.\d+$/.test(tag))
  if (tags.length === 0 && process.env['GITHUB_ACTIONS']) {
    throw new Error('The published versions are missing. Check out the code with its tags.')
  }
  return tags.map((tag) => {
    const files = git('ls-tree', '-r', '--full-tree', '--name-only', tag).split(/\r?\n/)
    const file = files.find((name) => name.endsWith('/database/migrations.ts'))
    const source = git('show', `${tag}:${file}`)
    const print = `${source}\nconsole.log(JSON.stringify(migrations))`
    const options = ['--no-warnings', '--input-type=module-typescript', '--eval', print]
    const output = execFileSync(process.execPath, options, { encoding: 'utf8' })
    return { tag, migrations: JSON.parse(output) as Migration[] }
  })
}

type Row = Record<string, string | number | Uint8Array | null>
const PICTURE = Uint8Array.from([0xff, 0xd8, 1, 2, 3])
/** From database version 5 on, a quality for video names its format. */
const qualities = (version: number): Record<'best' | 'small' | 'audio', QualityChoice> => {
  const container = version >= 5 ? { container: 'mkv' as const } : {}
  return {
    best: { kind: 'best', ...container },
    small: { kind: 'resolution', resolution: 720, ...container },
    audio: { kind: 'audio' },
  }
}

/** Where the videos are, and the files of the download that did not end. */
export interface Places {
  saveFolder: string
  workFolder: string
}
const PLACES: Places = {
  saveFolder: 'D:\\Süße Videos',
  workFolder: 'D:\\Süße Videos\\.grabmux-1',
}

/** Makes the database of an earlier version and fills it. */
export function fillOldDatabase(database: Database, migrations: readonly Migration[]): void {
  for (const { version, sql } of migrations) {
    database.exec(`${sql}; PRAGMA user_version = ${version}`)
  }
  fillRows(database)
}

/** Writes made-up content in the way of that version. What it does not have is left out. */
export function fillRows(database: Database, { saveFolder, workFolder } = PLACES): void {
  const version = database.prepare('PRAGMA user_version').pluck().get() as number
  const { best, small, audio } = qualities(version)
  const insert = (table: string, row: Row) => {
    const columns = database.prepare(`SELECT name FROM pragma_table_info('${table}')`).pluck().all()
    const names = Object.keys(row).filter((name) => columns.includes(name))
    if (names.length === 0) return
    const places = names.map(() => '?').join(', ')
    database
      .prepare(`INSERT OR REPLACE INTO ${table} (${names.join(', ')}) VALUES (${places})`)
      .run(...names.map((name) => row[name]))
  }
  for (const [key, value] of Object.entries({
    saveFolder,
    defaultQuality: small,
    noticeRead: true,
    theme: 'dark',
  })) {
    insert('settings', { key, value: JSON.stringify(value) })
  }
  const video = (id: string) => ({ video_id: id, title: `Title of ${id} ✓` })
  const at = '2026-12-22T10:00:00.000Z'
  for (const [id, quality] of Object.entries({ aaa: best, bbb: small, ccc: audio })) {
    const file = `${saveFolder}\\${id}.mkv`
    insert('downloads', {
      ...video(id),
      quality: JSON.stringify(quality),
      file_path: file,
      finished_at: at,
    })
  }
  const waiting = { quality: JSON.stringify(best), added_at: at, subtitles: null }
  insert('queue_items', { ...video('ddd'), ...waiting, position: 1, state: 'waiting' })
  insert('queue_items', {
    ...video('eee'),
    ...waiting,
    position: 2,
    state: 'failed',
    failure: 'network',
  })
  insert('unfinished_downloads', {
    ...video('fff'),
    quality: JSON.stringify(best),
    folder: workFolder,
    started_at: at,
    subtitles: null,
  })
  insert('pictures', { video_id: 'aaa', jpeg: PICTURE })
}

/** Everything that the user would miss, as the present version of the app reads it. */
export function contentOf(database: Database) {
  const { saveFolder, defaultQuality, noticeRead } = new SettingsStore(database, 'none').get()
  const theme = database.prepare("SELECT value FROM settings WHERE key = 'theme'").pluck().get()
  const pictures = database.prepare('SELECT jpeg FROM pictures').pluck().all() as Uint8Array[]
  return {
    settings: { saveFolder, defaultQuality, noticeRead, theme },
    history: new HistoryStore(database).list().map(({ title, quality, file, finishedAt }) => ({
      title,
      quality,
      file,
      finishedAt,
    })),
    queue: new QueueStore(database)
      .list()
      .map(({ videoId, quality, state, failure }) => ({ videoId, quality, state, failure })),
    unfinished: new UnfinishedStore(database)
      .list()
      .map(({ videoId, quality, folder }) => ({ videoId, quality, folder })),
    pictures: pictures.map((picture) => [...picture]),
  }
}

/** What contentOf() must find after an update from a database of this version. */
export function expectedContent(
  version: number,
  { saveFolder, workFolder } = PLACES,
): ReturnType<typeof contentOf> {
  const { best, small, audio } = qualities(5)
  const finishedAt = Date.parse('2026-12-22T10:00:00.000Z')
  const saved = (id: string, quality = best) => ({
    title: `Title of ${id} ✓`,
    quality,
    file: `${saveFolder}\\${id}.mkv`,
    finishedAt,
  })
  return {
    settings: {
      saveFolder,
      // The default has its format in a setting of its own.
      defaultQuality: version >= 5 ? small : qualities(1).small,
      noticeRead: true,
      theme: '"dark"',
    },
    history: [saved('ccc', audio), saved('bbb', small), saved('aaa', best)],
    queue: [
      { videoId: 'ddd', quality: best, state: 'waiting', failure: null },
      { videoId: 'eee', quality: best, state: 'failed', failure: version >= 2 ? 'network' : null },
    ],
    unfinished: version >= 3 ? [{ videoId: 'fff', quality: best, folder: workFolder }] : [],
    pictures: version >= 6 ? [[...PICTURE]] : [],
  }
}
