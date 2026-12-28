import type { Database } from '../src/backend/database/database'
import type { QualityChoice } from '../src/facts/video/quality'

// Only types come from other files, so the scripts for the emulator can use this without a build.

type Row = Record<string, string | number | Uint8Array | null>
export const PICTURE = Uint8Array.from([0xff, 0xd8, 1, 2, 3])
/** From database version 5 on, a quality for video names its format. */
export const qualities = (version: number): Record<'best' | 'small' | 'audio', QualityChoice> => {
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
export const PLACES: Places = {
  saveFolder: 'D:\\Süße Videos',
  workFolder: 'D:\\Süße Videos\\.grabmux-1',
}

/** Writes made-up content in the way of that version. What it does not have is left out. */
export function fillRows(database: Database, { saveFolder, workFolder } = PLACES): void {
  const version = database.prepare('PRAGMA user_version').pluck().get() as number
  const { best, small, audio } = qualities(version)
  const slash = saveFolder.includes('\\') ? '\\' : '/'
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
    const file = `${saveFolder}${slash}${id}.mkv`
    insert('downloads', {
      ...video(id),
      quality: JSON.stringify(quality),
      file_path: file,
      finished_at: at,
      duration_seconds: 217,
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
  insert('failed_downloads', {
    ...video('ggg'),
    quality: JSON.stringify(audio),
    subtitles: null,
    failure: 'refused',
    log: 'ggg.log',
    failed_at: at,
  })
  insert('pictures', { video_id: 'aaa', jpeg: PICTURE })
}
