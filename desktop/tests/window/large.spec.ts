import { expect, test } from '@playwright/test'
import { launchApp } from './launch'
import { fullProfile, SAVED } from './many-videos'
import { menuLine, button, openPart, queueRows } from './screen'

/** The ticket allows this much, also on a slow PC. */
const LONGEST_MS = 3000

test('opens quickly with thousands of videos', async () => {
  const profile = await fullProfile()
  const start = Date.now()
  const app = await launchApp(profile)
  const page = await app.firstWindow()
  await openPart(page, 'Downloading')
  await expect(page.getByText('Waiting video 1', { exact: true }).first()).toBeVisible()
  expect(Date.now() - start).toBeLessThan(LONGEST_MS)
  await expect(queueRows(page)).toHaveCount(50)
  await button(page, 'Show more').click()
  await expect(queueRows(page)).toHaveCount(100)

  const then = Date.now()
  await openPart(page, 'Saved')
  await expect(page.getByText(`Saved video ${SAVED}`).first()).toBeVisible()
  await openPart(page, 'Downloading')
  await button(page, 'More: Waiting video 2').click()
  await menuLine(page, 'Move up: Waiting video 2').click()
  await expect(queueRows(page).first()).toContainText('Waiting video 2')
  expect(Date.now() - then).toBeLessThan(LONGEST_MS)
  await app.close()
})
