import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { fakeEngine } from './fake-engine'
import { ignoreOwnMouse, launchApp, newProfile } from './launch'
import { addToQueue, button, menuLine, openPart, queueRows, saveTo } from './screen'

// How the page Downloading says what waits, what failed and what can be moved.
let app: ElectronApplication
let page: Page

test.beforeEach(async () => {
  const videos = {
    works_00001: { title: 'Kites' },
    works_00002: { title: 'Boats' },
    broken_0001: { title: 'Broken', download: { error: 'ERROR: something new' } },
  }
  app = await launchApp(newProfile(), [], fakeEngine(join(newProfile(), 'engine'), videos))
  page = await app.firstWindow()
  await saveTo(app, page, newProfile())
})
test.afterEach(() => app.close())

const row = (title: string) => queueRows(page).filter({ hasText: title })
const css = (title: string, inside: string, name: string) =>
  row(title)
    .locator(inside)
    .first()
    .evaluate((element, name) => getComputedStyle(element).getPropertyValue(name), name)

test('puts what failed above what waits, and says each state with a word', async () => {
  await addToQueue(page, 'broken_0001')
  await openPart(page, 'Downloading')
  await button(page, 'Start all').click()
  const failed = page.getByRole('region', { name: 'Not saved' })
  await expect(failed).toContainText('Failed: ')
  await addToQueue(page, 'works_00001', 'works_00002')
  await openPart(page, 'Downloading')
  await expect(queueRows(page)).toContainText(['Broken', 'Kites', 'Boats'])
  await expect(row('Kites')).toContainText('Paused, Best quality (MP4), next')
  await expect(page.getByRole('region', { name: 'Next' })).not.toContainText('Broken')
  // The quality of the one that failed is in its menu.
  await button(page, 'More: Broken').click()
  await expect(page.getByRole('menu', { name: 'More: Broken' })).toHaveAccessibleDescription(
    /Best quality \(MP4\)/,
  )
})

for (const colorScheme of ['light', 'dark'] as const) {
  test(`shows what can be dragged, and lifts it, in the ${colorScheme} theme`, async () => {
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await addToQueue(page, 'works_00001', 'works_00002')
    await openPart(page, 'Downloading')
    await ignoreOwnMouse(app)
    const sign = 'div + svg'
    // Windows can still say late that its own mouse has left the window. Then the test points again.
    await expect(async () => {
      await page.mouse.move(5, 300)
      expect(await css('Boats', sign, 'opacity')).toBe('0')
      await row('Boats').hover()
      expect(await css('Boats', sign, 'opacity')).toBe('1')
    }).toPass({ timeout: 15_000 })
    expect(await css('Kites', sign, 'opacity')).toBe('0')

    const { x, y } = (await row('Boats').boundingBox())!
    await page.mouse.move(x + 150, y + 10)
    await page.mouse.down()
    await page.mouse.move(x + 150, y - 30, { steps: 5 })
    const held = page.locator('[data-held=true]')
    await expect(held).toContainText('Boats')
    const chosen = colorScheme === 'light' ? 'rgb(255, 231, 163)' : 'rgb(77, 61, 10)'
    await expect(held).toHaveCSS('background-color', chosen)
    await page.keyboard.press('Escape')
    await page.mouse.up()
    await expect(held).toHaveCount(0)

    // The keyboard finds the same in the menu.
    await button(page, 'More: Boats').focus()
    await expect(menuLine(page, 'Move up: Boats')).toHaveCount(0)
    await page.keyboard.press('Enter')
    await expect(menuLine(page, 'Move up: Boats')).toBeEnabled()
  })
}

test('offers the way on where nothing is', async () => {
  await addToQueue(page, 'works_00001')
  await openPart(page, 'Saved')
  const main = page.getByRole('main')
  await expect(main).toContainText('Your videos will be here once they are saved.')
  await expect(button(page, 'Send to phone')).toBeVisible()
  await expect(button(page, 'Paste a link')).toBeVisible()
})
