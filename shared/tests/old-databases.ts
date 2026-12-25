import { execFileSync } from 'node:child_process'
import type { Database } from '../src/backend/database/database'
import { FailedStore } from '../src/backend/database/failed'
import { HistoryStore } from '../src/backend/database/history'
import type { Migration } from '../src/backend/database/migrations'
import { SettingsStore } from '../src/backend/database/settings'
import { UnfinishedStore } from '../src/backend/database/unfinished'
import { QueueStore } from '../src/backend/queue/queue-store'
import { fillRows, PICTURE, PLACES, qualities } from './made-up-content'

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

/** Makes the database of an earlier version and fills it. */
export function fillOldDatabase(database: Database, migrations: readonly Migration[]): void {
  for (const { version, sql } of migrations) {
    database.exec(`${sql}; PRAGMA user_version = ${version}`)
  }
  fillRows(database)
}

/** Everything that the user would miss, as the present version of the app reads it. */
export function contentOf(database: Database) {
  const { saveFolder, defaultQuality, noticeRead } = new SettingsStore(database, 'none').get()
  const theme = database.prepare("SELECT value FROM settings WHERE key = 'theme'").pluck().get()
  const pictures = database.prepare('SELECT jpeg FROM pictures').pluck().all() as Uint8Array[]
  return {
    settings: { saveFolder, defaultQuality, noticeRead, theme },
    history: new HistoryStore(database)
      .list()
      .map(({ title, quality, file, finishedAt, durationSeconds }) => ({
        title,
        quality,
        file,
        finishedAt,
        durationSeconds,
      })),
    queue: new QueueStore(database)
      .list()
      .map(({ videoId, quality, state, failure }) => ({ videoId, quality, state, failure })),
    unfinished: new UnfinishedStore(database)
      .list()
      .map(({ videoId, quality, folder }) => ({ videoId, quality, folder })),
    failed: new FailedStore(database)
      .list()
      .map(({ videoId, quality, failure, log }) => ({ videoId, quality, failure, log })),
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
    durationSeconds: version >= 8 ? 217 : null,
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
    failed:
      version >= 7 ? [{ videoId: 'ggg', quality: audio, failure: 'refused', log: 'ggg.log' }] : [],
    pictures: version >= 6 ? [[...PICTURE]] : [],
  }
}
