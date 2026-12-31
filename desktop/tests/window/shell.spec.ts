import { execFile } from 'node:child_process'
import { createRequire } from 'node:module'
import { promisify } from 'node:util'
import { expect, test, type Page } from '@playwright/test'
import { SETTINGS_GROUPS } from '../../../shared/src/ui/settings/settings-choices'
import { fakeDetails, linkOf, sampleVideo } from './fake-details'
import { launchApp, newProfile, projectRoot } from './launch'
import { pasteLink } from './paste'
import { button, openOption, openPart, openSettings, panel, partButton, saveFolder } from './screen'

const electronPath = createRequire(import.meta.url)('electron') as string

/** Nothing is cut off sideways, and the way back is in view. */
async function expectToFit(page: Page) {
  const check = async () => {
    const extra = await page.evaluate(() =>
      [document.documentElement, document.querySelector('main')!].map(
        (element) => element.scrollWidth - element.clientWidth,
      ),
    )
    expect(extra).toEqual([0, 0])
  }
  await expect(button(page, 'Settings')).toBeInViewport({ ratio: 1 })
  await check()
  for (const group of SETTINGS_GROUPS) {
    await openSettings(page, group)
    await expect(page.getByRole('region', { name: group, exact: true })).toBeVisible()
    // With everything in it unfolded.
    const folded = page.getByRole('main').locator('[aria-expanded=false]')
    for (let left = await folded.count(); left > 0; left -= 1) await folded.first().click()
    await expect(folded).toHaveCount(0)
    await expect(partButton(page, 'Saved')).toBeInViewport({ ratio: 1 })
    await check()
  }
  await button(page, 'About and licences').click()
  await check()
  await openAgain(page)
  await button(page, 'Which sites work').click()
  await check()
  await openAgain(page)
  await openSettings(page, 'App')
  await button(page, 'Apps').click()
  await check()
  await openAgain(page)
  await openPart(page, 'Saved')
}
const openAgain = (page: Page) => button(page, 'Back to Settings').click()

test('reaches every page with the keyboard', async () => {
  const app = await launchApp()
  try {
    const page = await app.firstWindow()
    await expect(saveFolder(page)).toContainText(/Goes to[A-Z]:\\/)

    // The link field has the focus at the start, and the order is the one on the screen.
    const link = page.getByLabel('Video link')
    await expect(link).toBeFocused()
    for (const name of ['Paste', /Change folder$/, 'I understand']) {
      await page.keyboard.press('Tab')
      await expect(page.getByRole('button', { name })).toBeFocused()
    }
    // Before the field are the logo and Settings, in the title bar.
    await link.focus()
    await page.keyboard.press('Shift+Tab')
    await expect(button(page, 'Settings')).toBeFocused()
    await expect(button(page, 'Settings')).toHaveCSS('outline-style', 'solid')
    await page.keyboard.press('Enter')
    await expect(page.getByRole('heading', { level: 1, name: 'Settings' })).toBeVisible()
    await expect(button(page, 'Settings')).toBeFocused()
    await page.keyboard.press('Tab')
    const groups = page.getByRole('navigation', { name: 'Settings' })
    await expect(groups.getByRole('button', { name: 'Saving' })).toBeFocused()
    await expect(groups.locator('[aria-current=page]')).toHaveText('Saving')

    // About is a part of Settings, and the way back gets the focus.
    await openSettings(page, 'Help')
    await button(page, 'About and licences').focus()
    await page.keyboard.press('Space')
    await expect(page.getByRole('heading', { level: 1, name: 'About and licences' })).toBeVisible()
    await expect(button(page, 'Back to Settings')).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(groups.locator('[aria-current=page]')).toHaveText('Help')
  } finally {
    await app.close()
  }
})

test('opens a panel that Escape closes, and goes on at the link', async () => {
  const app = await launchApp()
  try {
    const page = await app.firstWindow()
    const video = { ...sampleVideo, subtitles: [{ id: 'en', name: 'English', isAutomatic: false }] }
    await fakeDetails(app, { sample_0001: { reply: { status: 'ok', video } } })
    await pasteLink(page, linkOf('sample_0001'))
    await openOption(page, 'Subtitles')
    await expect(page.getByRole('dialog', { name: 'Subtitles' })).toBeVisible()
    // One step back, and only then out of the panel.
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog', { name: 'Options' })).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog', { name: 'Video' })).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(panel(page)).toHaveCount(0)
    await expect(page.getByLabel('Video link')).toHaveValue('')
    await expect(page.getByLabel('Video link')).toBeFocused()
  } finally {
    await app.close()
  }
})

test('stays usable at the smallest size and at 150% scaling', async () => {
  const app = await launchApp(newProfile(), ['--force-device-scale-factor=1.5'])
  try {
    const page = await app.firstWindow()
    expect(await page.evaluate(() => devicePixelRatio)).toBe(1.5)
    await expectToFit(page)
    await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.setSize(1, 1))
    await expect.poll(() => page.evaluate(() => innerWidth)).toBeLessThanOrEqual(640)
    await expectToFit(page)
  } finally {
    await app.close()
  }
})

test('runs only one copy at a time', async () => {
  const profile = newProfile()
  const app = await launchApp(profile)
  try {
    const page = await app.firstWindow()
    const args = [projectRoot, `--user-data-dir=${profile}`]
    await promisify(execFile)(electronPath, args, { timeout: 15_000 })
    expect(app.windows()).toHaveLength(1)
    await expect(page.getByLabel('Video link')).toBeVisible()
  } finally {
    await app.close()
  }
})
