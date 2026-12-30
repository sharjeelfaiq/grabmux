import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Locator, type Page } from '@playwright/test'
import type { HistoryList } from '../../../shared/src/api'
import { MENU_GROUPS } from '../../../shared/src/ui/common/menu-groups'
import { fakeEngine } from './fake-engine'
import { launchApp, newProfile } from './launch'
import { linkField } from './paste'
import { button, menuLine, openPart } from './screen'

// How every menu is used, in the smallest window that Grabmux can have.
let app: ElectronApplication
let page: Page
let picture: (name: string) => Promise<void>
test.beforeEach(async () => {
  const info = test.info()
  app = await launchApp(newProfile(), [], fakeEngine(join(newProfile(), 'engine'), {}))
  page = await app.firstWindow()
  picture = async (name) => void (await page.screenshot({ path: info.outputPath(`${name}.png`) }))
  const others = Array.from({ length: 12 }, (_, index) => `Walk ${index + 1}`)
  const titles = ['Kites', 'Boats', 'Kites at sea', 'Hills', 'A pond', 'Trains', ...others]
  const items = titles.map((title, index) => ({
    ...{ id: 99 - index, videoId: index < 4 ? `works_0000${index}` : `vimeo:${index}`, title },
    ...{ quality: { kind: 'best' }, file: `C:\\${title}.mp4`, durationSeconds: 60 },
    ...{ bytes: 1024 ** 2, finishedAt: 1e12 - index * 1000 },
  })) satisfies HistoryList
  await app.evaluate(({ ipcMain, BrowserWindow }, items) => {
    ipcMain.removeHandler('history:get')
    ipcMain.handle('history:get', () => items)
    BrowserWindow.getAllWindows()[0]!.setContentSize(640, 440)
  }, items)
  await page.reload()
  await openPart(page, 'Saved')
})
test.afterEach(() => app.close())

const more = (title: string) => button(page, `More: ${title}`)
const menu = (name: string) => page.getByRole('menu', { name, exact: true })
/** The box around the lines and the facts, which scrolls. */
const boxOf = (lines: Locator) => lines.locator('xpath=ancestor-or-self::*[@popover]')

async function expectInWindow(box: Locator) {
  const { x, y, width, height } = (await box.boundingBox())!
  const window = await page.evaluate(() => ({ width: innerWidth, height: innerHeight }))
  expect(x).toBeGreaterThanOrEqual(0)
  expect(y).toBeGreaterThanOrEqual(0)
  expect(x + width).toBeLessThanOrEqual(window.width)
  expect(y + height).toBeLessThanOrEqual(window.height)
}

test('shows every line of a long menu in a low window', async () => {
  // The first one is below the title bar, and the others are further down.
  for (const title of ['Kites', 'Boats', 'Hills', 'Trains']) {
    await more(title).scrollIntoViewIfNeeded()
    await more(title).click()
    const box = boxOf(menu(`More: ${title}`))
    await expectInWindow(box)
    const bar = await box.evaluate((box: HTMLElement) => box.offsetWidth - box.clientWidth - 2)
    expect(bar).toBeGreaterThan(5)
    await picture(`menu-${title}`)
    // What it is about stands above the lines.
    await expect(box.getByText(title, { exact: true })).toBeInViewport({ ratio: 1 })
    await expect(box.getByText(`C:\\${title}.mp4`)).toBeInViewport({ ratio: 1 })
    await box.hover()
    await page.mouse.wheel(0, 2000)
    await expect(menuLine(page, `Delete file: ${title}`)).toBeInViewport({ ratio: 1 })
    await page.keyboard.press('Escape')
    await expect(box).toBeHidden()
  }
})

test('has groups, with deleting last and apart', async () => {
  await page.emulateMedia({ colorScheme: 'light' })
  const groups = menu('More: Kites').getByRole('group')
  await more('Kites').click()
  const names = await groups.evaluateAll((all) => all.map((one) => one.ariaLabel))
  expect(names).toEqual([...MENU_GROUPS])
  await expect(groups.nth(2).getByRole('menuitem')).toHaveText(['Remove from list'])
  await expect(groups.last().getByRole('menuitem')).toHaveText(['Delete file'])
  const colourOf = (line: Locator) => line.evaluate((one) => getComputedStyle(one).color)
  expect(await colourOf(menuLine(page, 'Delete file: Kites'))).toBe('rgb(163, 38, 27)')
  expect(await colourOf(menuLine(page, 'Remove from list: Kites'))).toBe('rgb(18, 21, 18)')
  const forms = await groups
    .getByRole('menuitem')
    .evaluateAll((all) =>
      all.map((one) => `${one.clientHeight} ${getComputedStyle(one).borderRadius}`),
    )
  expect([...new Set(forms)]).toEqual(['36 4px'])
  const boxes = await groups.evaluateAll((all) => all.map((one) => one.getBoundingClientRect()))
  for (const [index, { top }] of boxes.slice(1).entries()) {
    expect(top - boxes[index]!.bottom).toBeCloseTo(4, 1)
  }

  // Its button is marked meanwhile, but not when the mouse has opened it somewhere else.
  await expect(more('Kites')).toHaveAttribute('aria-expanded', 'true')
  await page.keyboard.press('Escape')
  await expect(more('Kites')).not.toHaveAttribute('aria-expanded')
  await button(page, 'Watch: Kites').click({ button: 'right' })
  await expect(menu('More: Kites')).toBeVisible()
  await expect(more('Kites')).not.toHaveAttribute('aria-expanded')
})

test('is used with the keys', async () => {
  const lines = menu('More: Boats').getByRole('menuitem')
  await more('Boats').focus()
  await page.keyboard.press('Enter')
  await expect(lines.first()).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await expect(lines.nth(1)).toBeFocused()
  await page.keyboard.press('End')
  await expect(lines.last()).toBeFocused()
  await expect(lines.last()).toBeInViewport({ ratio: 1 })
  // After the last one comes the first.
  await page.keyboard.press('ArrowDown')
  await expect(lines.first()).toBeFocused()
  await page.keyboard.press('ArrowUp')
  await expect(lines.last()).toBeFocused()
  await page.keyboard.press('Home')
  await expect(lines.first()).toBeFocused()
  // Two lines begin with a C, and each press goes to the next one.
  for (const name of ['Collections', 'Copy link', 'Change name']) {
    await page.keyboard.press('c')
    await expect(page.locator(':focus')).toHaveText(/^C/)
    if (name === 'Copy link') await expect(page.locator(':focus')).not.toHaveText('Change name')
  }

  await page.keyboard.press('Escape')
  await expect(menu('More: Boats')).toBeHidden()
  await expect(more('Boats')).toBeFocused()
  // From below, as in other apps.
  await page.keyboard.press('ArrowUp')
  await expect(lines.last()).toBeFocused()
  // Tab leaves the menu and goes on from its button.
  await page.keyboard.press('Tab')
  await expect(menu('More: Boats')).toBeHidden()
  await expect(more('Boats')).not.toBeFocused()

  await more('Boats').focus()
  await page.keyboard.press('Space')
  await page.keyboard.press('d')
  await page.keyboard.press('d')
  await expect(menuLine(page, 'Delete file: Boats')).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(menu('More: Boats')).toBeHidden()
  await expect(page.getByRole('dialog')).toContainText('Boats')
  await page.keyboard.press('Escape')
  await expect(more('Boats')).toBeFocused()
})

test('goes on with the keys after a click', async () => {
  await more('Kites').click()
  await page.keyboard.press('ArrowDown')
  await expect(menu('More: Kites').getByRole('menuitem').first()).toBeFocused()
  await more('Kites').click()
  await expect(menu('More: Kites')).toBeHidden()
})

test('chooses the order without closing', async () => {
  const order = button(page, 'Order and site')
  await order.focus()
  await page.keyboard.press('Enter')
  const lines = page.getByRole('menuitemradio')
  await expect(lines.first()).toBeFocused()
  await expect(lines.first()).toBeChecked()
  await expectInWindow(boxOf(menu('Order and site')))
  await picture('order')
  await page.keyboard.press('v')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('menuitemradio', { name: 'Vimeo' })).toBeChecked()
  await expect(page.getByRole('menuitemradio', { name: 'Vimeo' })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(button(page, 'Order and site, changed')).toBeFocused()
})

test('goes from the link field through what was found, and back', async () => {
  await linkField(page).fill('kites')
  const found = menu('Found for these words')
  const lines = found.getByRole('menuitem')
  await expect(lines).toHaveCount(4)
  await expectInWindow(found)
  await picture('found')
  await page.keyboard.press('ArrowDown')
  await expect(lines.first()).toBeFocused()
  await page.keyboard.press('End')
  await expect(lines.last()).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await expect(linkField(page)).toBeFocused()
  // Home belongs to the words while they are written.
  await page.keyboard.press('Home')
  await expect(linkField(page)).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('ArrowDown')
  await expect(lines.nth(1)).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(found).toBeHidden()
  await expect(linkField(page)).toBeFocused()
  await expect(linkField(page)).toHaveValue('kites')
})
