import { readFileSync } from 'node:fs'
import path from 'node:path'
import { expect, test } from '@playwright/test'
import { FUNCTIONS, hasSince, type FunctionName } from '../src/lib/functions'

/** What the download page and the privacy page say, with the functions of the versions that this build knows. */
const { newest, android } = JSON.parse(
  readFileSync(path.join(import.meta.dirname, '../src/generated/releases.json'), 'utf8'),
) as { newest: { version: string }; android: { version: string } }
const published = { windows: newest.version, android: android.version }
const has = (name: FunctionName) =>
  (['windows', 'android'] as const).some((system) =>
    hasSince(FUNCTIONS[name], system, published, process.env.SHOW_ALL === '1'),
  )

test('the download page says how the engine is renewed', async ({ page }) => {
  await page.goto('/download')
  const renewed =
    'Its download engine is renewed when you say so, or by itself if you switch that on.'
  await expect(page.locator('#updates')).toContainText(
    has('keepWorking') ? renewed : 'The same goes for its download engine.',
  )
  await expect(page.getByText(renewed)).toHaveCount(has('keepWorking') ? 2 : 0)
  await expect(page.locator('#free')).toContainText('There is no paid version')
  await expect(page.locator('#space')).toContainText('about twice its size for a while')
  await expect(page.getByText('No is chosen first')).toHaveCount(has('terminal') ? 1 : 0)
  await expect(page.locator('#other-ways')).toHaveCount(
    has('store') || has('winget') || has('windows10') ? 1 : 0,
  )
})

/** The sentences that the owner approved for each function (docs/maintenance.md). */
const APPROVED: Partial<Record<FunctionName, string[]>> = {
  keepWorking: [
    'Looks for a new yt-dlp or Deno, at each start. If you switched on that they renew themselves, also once a day',
  ],
  goOnWatching: ['for a long video or recording, the place where you stopped'],
  searchText: [
    'the text of saved videos that have subtitles, unless you switch that off',
    'Asks the site for the subtitles of a video that you save, once, to keep its text',
  ],
  aiSearch: [
    'the last 20 things that AI apps did',
    'If you allow it with a second switch, an AI app can search your saved videos and see single pictures of them. What it finds goes to the AI app and to the company behind it.',
  ],
}

test('the privacy page speaks of a function once a version has it', async ({ page }) => {
  await page.goto('/privacy')
  for (const [name, sentences] of Object.entries(APPROVED))
    for (const sentence of sentences)
      await expect(page.getByText(sentence)).toHaveCount(has(name as FunctionName) ? 1 : 0)
  await expect(page.getByRole('heading', { name: 'AI apps' })).toHaveCount(has('aiApps') ? 1 : 0)
  await expect(page.locator('main')).not.toContainText('counts nothing')
})

test('nothing is called planned on a page for visitors', async ({ page }) => {
  for (const address of ['/download', '/privacy', '/terms']) {
    await page.goto(address)
    const planned = page.getByText('(planned)')
    await expect(planned.first()).toBeVisible({ visible: process.env.SHOW_ALL === '1' })
  }
})

test('the page about the age limit says when Grabmux can save such a video', async ({ page }) => {
  await page.goto('/help/age-check')
  await expect(page.locator('main')).toContainText('you can use its sign-in')
  await expect(page.locator('main')).not.toContainText('cannot save it.')
})
