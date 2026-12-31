import { execFileSync } from 'node:child_process'
import { copyFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { ffmpeg } from '../engine/local-video'
import { launchApp, newProfile } from './launch'
import { button, openPart } from './screen'

// The real page and backend with real files. Each is long enough for a few steps of the test on a slow computer.

const NAMES = ['Kites 1', 'Kites 2', 'Kites 3', 'Kites 4', 'Kites 5']
let folder: string
let app: ElectronApplication
let page: Page
const fileOf = (name: string) => join(folder, `${name}.mp4`)

test.beforeEach(async () => {
  folder = newProfile()
  const [first, ...others] = NAMES
  const picture = ['-f', 'lavfi', '-i', 'color=s=64x36:r=5', '-t', '6']
  execFileSync(ffmpeg, ['-v', 'error', ...picture, '-c:v', 'libopenh264', fileOf(first!)])
  for (const name of others) copyFileSync(fileOf(first!), fileOf(name))
  const profile = newProfile()
  // The first start makes the database.
  app = await launchApp(profile)
  await expect((await app.firstWindow()).getByRole('main')).toBeVisible()
  await app.close()
  const database = new DatabaseSync(join(profile, 'grabmux.db'))
  for (const [index, name] of NAMES.entries()) {
    const at = new Date(Date.UTC(2026, 5, 20 - index)).toISOString()
    database
      .prepare(
        `INSERT INTO downloads (title, video_id, file_path, finished_at, quality)
         VALUES (?, ?, ?, ?, '{"kind":"best"}')`,
      )
      .run(name, `kites_0000${index}`, fileOf(name), at)
  }
  database.close()
  app = await launchApp(profile)
  page = await app.firstWindow()
  await openPart(page, 'Saved')
})
test.afterEach(() => app.close())

const title = () => page.getByRole('main', { name: 'Watch' }).getByRole('heading')
const options = () => page.getByRole('group', { name: 'Options' })
const after = (name: string) =>
  options().getByRole('radiogroup', { name: 'After the video' }).getByRole('radio', { name })
/** The page has another title a moment after the key. */
async function goTo(key: string, before: string) {
  await page.keyboard.press(key)
  await expect(title()).not.toHaveText(before)
  return (await title().textContent())!
}

test('shows each saved video once by chance, and goes back the same way', async () => {
  await button(page, 'Watch: Kites 3').click()
  await expect(title()).toHaveText('Kites 3')
  await page.keyboard.press('Space')
  await expect(button(page, 'Play')).toBeVisible()
  await button(page, 'Options').click()
  // The keyboard chooses it like any other.
  await after('Next video').focus()
  await page.keyboard.press('Space')
  await page.keyboard.press('ArrowRight')
  await expect(after('Shuffle')).toBeChecked()
  await page.keyboard.press('Escape')
  await expect(title()).toHaveText('Kites 3')
  await expect(button(page, 'Video before this one')).toBeDisabled()

  // Without a key, the next one comes at the end.
  await button(page, 'Play').click()
  await expect(title()).not.toHaveText('Kites 3', { timeout: 15_000 })
  const seen = ['Kites 3', (await title().textContent())!]
  for (let i = 0; i < 3; i++) seen.push(await goTo('ArrowDown', seen.at(-1)!))
  expect(seen.toSorted()).toEqual(NAMES)
  await expect(button(page, 'Next video')).toBeDisabled()
  const back = [seen.at(-1)!]
  for (let i = 0; i < 4; i++) back.push(await goTo('ArrowUp', back.at(-1)!))
  expect(back).toEqual(seen.toReversed())
})

test('keeps the choice for the next video, and passes over a file that is gone', async () => {
  // Before anything is watched, because the player can still have a file that it has loaded.
  for (const name of ['Kites 2', 'Kites 4']) rmSync(fileOf(name))
  await button(page, 'Watch: Kites 1').click()
  await button(page, 'Options').click()
  await after('Shuffle').check()
  await page.keyboard.press('Escape')
  await page.keyboard.press('Escape')
  await button(page, 'Watch: Kites 5').click()
  await button(page, 'Options').click()
  await expect(after('Shuffle')).toBeChecked()
  await page.keyboard.press('Escape')
  await expect(title()).toHaveText('Kites 5')
  // Two are left, whichever comes first, and the last one stays at its end.
  await expect(async () => {
    await page.keyboard.press('ArrowDown')
    await expect(button(page, 'Next video')).toBeDisabled({ timeout: 500 })
  }).toPass()
  await expect(title()).toHaveText(/Kites [13]/)
  await expect(button(page, 'Play')).toBeVisible({ timeout: 15_000 })
})
