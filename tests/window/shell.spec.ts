import { execFile } from 'node:child_process'
import { createRequire } from 'node:module'
import { promisify } from 'node:util'
import { expect, test, type Page } from '@playwright/test'
import { launchApp, newProfile, projectRoot } from './launch'

const electronPath = createRequire(import.meta.url)('electron') as string

/** Nothing is cut off sideways, and the menu is in view. */
async function expectToFit(page: Page) {
  for (const name of ['Download', 'Queue', 'History', 'Settings', 'About and licences']) {
    await page.getByRole('button', { name, exact: true }).first().click()
    const current = page.getByRole('navigation').locator('[aria-current=page]')
    await expect(current).toHaveText(name.startsWith('About') ? 'Settings' : name)
    await expect(current).toBeInViewport({ ratio: 1 })
    const extra = await page.evaluate(() =>
      [document.documentElement, document.querySelector('main')!].map(
        (element) => element.scrollWidth - element.clientWidth,
      ),
    )
    expect(extra).toEqual([0, 0])
  }
}

test('reaches every page with the keyboard', async () => {
  const app = await launchApp()
  try {
    const page = await app.firstWindow()
    const menu = page.getByRole('navigation', { name: 'Pages' })
    await expect(menu.locator('[aria-current=page]')).toHaveText('Download')
    await expect(page.getByRole('group', { name: 'Save folder' })).toContainText(/Save to[A-Z]:\\/)

    // The link field has the focus at the start. The menu is before it, the notice after it.
    const link = page.getByLabel('YouTube link')
    await expect(link).toBeFocused()
    for (const name of ['Paste link', 'Change folder', 'I understand']) {
      await page.keyboard.press('Tab')
      await expect(page.getByRole('button', { name })).toBeFocused()
    }
    await link.focus()
    await page.keyboard.press('Shift+Tab')
    const settings = menu.getByRole('button', { name: 'Settings' })
    await expect(settings).toBeFocused()
    await expect(settings).toHaveCSS('outline-style', 'solid')
    await page.keyboard.press('Enter')
    await expect(page.getByRole('heading', { level: 1, name: 'Settings' })).toBeAttached()

    // About is a part of Settings, and the way back gets the focus.
    await page.getByRole('button', { name: 'About and licences' }).focus()
    await page.keyboard.press('Space')
    await expect(page.getByRole('heading', { level: 1, name: 'About and licences' })).toBeAttached()
    await expect(menu.locator('[aria-current=page]')).toHaveText('Settings')
    await expect(page.getByRole('button', { name: 'Back to Settings' })).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(page.getByRole('heading', { level: 1, name: 'Settings' })).toBeAttached()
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
    await expect(page.getByRole('navigation')).toBeVisible()
  } finally {
    await app.close()
  }
})
