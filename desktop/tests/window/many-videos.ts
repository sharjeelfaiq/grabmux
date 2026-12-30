import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { launchApp, newProfile } from './launch'

const WAITING = 3000
export const SAVED = 5000
const idOf = (number: number) => `v${String(number).padStart(10, '0')}`

/** As after years of use. Without a file for all of them, theirs are missing. */
export async function fullProfile(file?: string) {
  const profile = newProfile()
  const app = await launchApp(profile)
  await app.firstWindow()
  await app.close()
  const database = new DatabaseSync(join(profile, 'grabmux.db'))
  database.exec('BEGIN')
  const save = database.prepare(
    'INSERT INTO downloads (video_id, title, quality, file_path, finished_at) VALUES (?, ?, ?, ?, ?)',
  )
  const quality = '{"kind":"best","container":"mkv"}'
  for (let i = 1; i <= SAVED; i++) {
    const at = new Date(Date.UTC(2026, 0, 1) + i * 3_600_000).toISOString()
    save.run(idOf(i), `Saved video ${i}`, quality, file ?? `C:/not-there/${i}.mkv`, at)
  }
  const wait = database.prepare(
    'INSERT INTO queue_items (position, video_id, title, quality, added_at) VALUES (?, ?, ?, ?, ?)',
  )
  for (let i = 1; i <= WAITING; i++)
    wait.run(i, idOf(SAVED + i), `Waiting video ${i}`, quality, '2026-12-01T10:00:00.000Z')
  database.exec('COMMIT')
  database.close()
  return profile
}
