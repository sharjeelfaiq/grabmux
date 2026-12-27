import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { expect, test } from '@playwright/test'
import { launchApp, newProfile } from './launch'
import { button, openPart, queueRows } from './screen'

const WAITING = 3000
const SAVED = 5000
/** The ticket allows this much, also on a slow PC. */
const LONGEST_MS = 3000

const idOf = (number: number) => `v${String(number).padStart(10, '0')}`

/** As after years of use. */
async function fullProfile() {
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
    save.run(idOf(i), `Saved video ${i}`, quality, `C:/not-there/${i}.mkv`, at)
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

test('opens quickly with thousands of videos', async () => {
  const profile = await fullProfile()
  const start = Date.now()
  const app = await launchApp(profile)
  const page = await app.firstWindow()
  await openPart(page, 'Downloading')
  await expect(page.getByText('Waiting video 1', { exact: true })).toBeVisible()
  expect(Date.now() - start).toBeLessThan(LONGEST_MS)
  await expect(queueRows(page)).toHaveCount(50)
  await button(page, 'Show more').click()
  await expect(queueRows(page)).toHaveCount(100)

  const then = Date.now()
  await openPart(page, 'Saved')
  await expect(page.getByText(`Saved video ${SAVED}`).first()).toBeVisible()
  await openPart(page, 'Downloading')
  await button(page, 'More: Waiting video 2').click()
  await button(page, 'Move up: Waiting video 2').click()
  await expect(queueRows(page).first()).toContainText('Waiting video 2')
  expect(Date.now() - then).toBeLessThan(LONGEST_MS)
  await app.close()
})
