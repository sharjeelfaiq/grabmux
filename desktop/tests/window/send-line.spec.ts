import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import type { HistoryList } from '../../../shared/src/api'
import { fakeEngine } from './fake-engine'
import { launchApp, newProfile } from './launch'
import { button, menuLine, openPart } from './screen'

// The line Send in the menu of a saved video, and the level behind it.
let app: ElectronApplication
let page: Page
const TITLES = ['Kites', 'Song', 'Photo', 'Status', 'Gone', 'Gone status']
test.beforeEach(async () => {
  app = await launchApp(newProfile(), [], fakeEngine(join(newProfile(), 'engine'), {}))
  page = await app.firstWindow()
  const items = TITLES.map((title, index) => ({
    ...{
      id: 9 - index,
      videoId: title.endsWith('tatus') ? `status:${index}` : `works_0000${index}`,
    },
    ...{ title, quality: { kind: title === 'Song' ? 'audio' : 'best' } },
    file: `C:\\${title}.${title === 'Song' ? 'm4a' : title === 'Photo' ? 'jpg' : 'mp4'}`,
    durationSeconds: title === 'Photo' ? null : 60,
    ...{ bytes: title.startsWith('Gone') ? null : 1024 ** 2, finishedAt: 1e12 - index * 1000 },
  })) as HistoryList
  await app.evaluate(({ ipcMain, BrowserWindow }, items) => {
    ipcMain.removeHandler('history:get')
    ipcMain.handle('history:get', () => items)
    BrowserWindow.getAllWindows()[0]!.setContentSize(640, 440)
  }, items)
  await page.reload()
  await openPart(page, 'Saved')
})
test.afterEach(() => app.close())

const menu = (name: string) => page.getByRole('menu', { name, exact: true })
const linesOf = (name: string) => menu(name).getByRole('menuitem')
const focused = () => page.locator(':focus')
/** From where the level comes that is shown now. */
const side = () =>
  page
    .locator('.menu:popover-open > [data-level]')
    .evaluate((level) => getComputedStyle(level).getPropertyValue('--from'))

test('has it for each kind of file, and shows the only way in its place', async () => {
  for (const title of ['Kites', 'Song', 'Photo']) {
    await button(page, `More: ${title}`).click()
    await expect(linesOf(`More: ${title}`).nth(1)).toHaveText('Send')
    await expect(menuLine(page, `Copy link: ${title}`)).toHaveCount(0)
    await menuLine(page, `Send: ${title}`).click()
    await expect(linesOf(`Send: ${title}`)).toHaveText(['Send to phone', 'Copy link'])
    await button(page, 'Back').click()
    await page.keyboard.press('Escape')
  }
  // A status has no address, and what is gone cannot be sent.
  for (const [title, only] of [
    ['Status', 'Send to phone'],
    ['Gone', 'Copy link'],
    ['Gone status', undefined],
  ] as const) {
    await button(page, `More: ${title}`).click()
    await expect(menuLine(page, `Send: ${title}`)).toHaveCount(0)
    await expect(linesOf(`More: ${title}`).nth(1)).toHaveText(only ?? 'Add to favourites')
    await page.keyboard.press('Escape')
  }
})

test('goes one level deep and back with the keys', async () => {
  const send = menuLine(page, 'Send: Kites')
  await button(page, 'More: Kites').focus()
  for (const [deeper, back] of [
    ['Enter', 'Escape'],
    ['ArrowRight', 'ArrowLeft'],
    ['Space', 'Alt+ArrowLeft'],
  ] as const) {
    await page.keyboard.press('Enter')
    await page.keyboard.press('ArrowDown')
    await expect(send).toBeFocused()
    await expect(send).toHaveAttribute('aria-haspopup', 'menu')
    await page.keyboard.press(deeper)
    await expect(menuLine(page, 'Send to phone: Kites')).toBeFocused()
    expect(await side()).toBe('24px')
    await page.keyboard.press('ArrowDown')
    await expect(menuLine(page, 'Copy link: Kites')).toBeFocused()
    // Above the first line is Back, so that no key is needed that nobody tells.
    await page.keyboard.press('Home')
    await expect(button(page, 'Back')).toBeFocused()
    await page.keyboard.press(back)
    await expect(send).toBeFocused()
    expect(await side()).toBe('-24px')
    // A second time, it closes.
    await page.keyboard.press('Escape')
    await expect(menu('More: Kites')).toBeHidden()
    await expect(button(page, 'More: Kites')).toBeFocused()
  }
  // To the right is nothing behind the other lines.
  await page.keyboard.press('Enter')
  await page.keyboard.press('ArrowRight')
  await expect(menuLine(page, 'Select: Kites')).toBeFocused()
})

test('is used with the mouse, also at the mouse and with its button for back', async () => {
  await button(page, 'Watch: Kites').click({ button: 'right' })
  await menuLine(page, 'Send: Kites').click()
  await page.mouse.click(5, 5, { button: 'middle' })
  await expect(menuLine(page, 'Copy link: Kites')).toBeVisible()
  // Chromium of the tests has no such button, so the window hears what it would hear then.
  const pressBack = () =>
    page.evaluate(() => window.dispatchEvent(new MouseEvent('mouseup', { button: 3 })))
  await pressBack()
  await expect(menuLine(page, 'Send: Kites')).toBeFocused()
  await pressBack()
  await expect(menu('More: Kites')).toBeHidden()

  // The step is short, so it lies right at its button, also where the long menu had to begin above it.
  const size = (height: number) =>
    app.evaluate(
      ({ BrowserWindow }, height) => BrowserWindow.getAllWindows()[0]!.setContentSize(900, height),
      height,
    )
  await size(700)
  await button(page, 'More: Song').click()
  const box = page.locator('.menu:popover-open')
  const dots = (await button(page, 'More: Song').boundingBox())!
  expect((await box.boundingBox())!.y).toBeLessThan(dots.y)
  await menuLine(page, 'Send: Song').click()
  expect((await box.boundingBox())!.y - dots.y - dots.height).toBeLessThan(6)
  await page.keyboard.press('Escape')
  expect((await box.boundingBox())!.y).toBeLessThan(dots.y)
  await page.keyboard.press('Escape')
  await size(440)

  // Closed one level deep, it begins with the menu again.
  await button(page, 'More: Kites').click()
  await menuLine(page, 'Send: Kites').click()
  await page.mouse.click(5, 300)
  await expect(menu('Send: Kites')).toBeHidden()
  await button(page, 'More: Kites').click()
  await expect(menuLine(page, 'Select: Kites')).toBeVisible()
  await menuLine(page, 'Send: Kites').click()
  await menuLine(page, 'Send to phone: Kites').click()
  await expect(page.getByRole('dialog', { name: 'Send to phone' })).toBeVisible()
  await expect(menu('Send: Kites')).toBeHidden()
})

test('stays on the same side of the mouse with too little room above and below it', async () => {
  await app.evaluate(({ BrowserWindow }) => {
    const [window] = BrowserWindow.getAllWindows()
    window!.setContentSize(1100, 640)
    window!.webContents.setZoomFactor(2)
  })
  const picture = button(page, 'Watch: Kites')
  let edge = 0
  // The page needs a moment for its new size.
  await expect(async () => {
    expect(await page.evaluate(() => innerHeight)).toBe(320)
    await picture.evaluate((one) => one.scrollIntoView({ block: 'center' }))
    const { x, y, width, height } = (await picture.boundingBox())!
    expect(y).toBeLessThan(150)
    expect(y + height).toBeGreaterThan(170)
    edge = x + width
  }).toPass()
  await page.mouse.click(edge - 4, 160, { button: 'right' })
  const left = async () => (await page.locator('.menu:popover-open').boundingBox())!.x
  const before = await left()
  await menuLine(page, 'Send: Kites').click()
  expect(await left()).toBe(before)
})

for (const [colorScheme, forcedColors] of [
  ['light', 'none'],
  ['dark', 'none'],
  ['dark', 'active'],
] as const) {
  test(`is seen with ${colorScheme}, contrast ${forcedColors}, at 200%`, async () => {
    await page.emulateMedia({ colorScheme, forcedColors, reducedMotion: 'reduce' })
    await app.evaluate(({ BrowserWindow }) =>
      BrowserWindow.getAllWindows()[0]!.webContents.setZoomFactor(2),
    )
    await button(page, 'More: Kites').focus()
    await page.keyboard.press('Enter')
    await page.keyboard.press('ArrowDown')
    await expect(menuLine(page, 'Send: Kites')).toBeInViewport({ ratio: 1 })
    const [sign, line] = await menuLine(page, 'Send: Kites').evaluate((line) => [
      getComputedStyle(line.querySelector('path')!).stroke,
      getComputedStyle(line).backgroundColor,
    ])
    expect(sign).not.toBe(line)
    await page.keyboard.press('Enter')
    const box = page.locator('.menu:popover-open')
    const isInside = await box.evaluate((box) => {
      const { left, top, right, bottom } = box.getBoundingClientRect()
      return (
        left >= 0 &&
        top >= 0 &&
        right <= innerWidth &&
        bottom <= innerHeight &&
        box.scrollWidth <= box.clientWidth
      )
    })
    expect(isInside).toBe(true)
    await expect(focused()).toBeInViewport({ ratio: 1 })
    // The group cuts off what lies around its lines, so all of the ring is inside.
    await expect(focused()).toHaveCSS('outline-offset', '-2px')
    await expect(focused()).toHaveCSS('outline-style', 'solid')
    await page.screenshot({
      path: test.info().outputPath(`send-${colorScheme}-${forcedColors}.png`),
    })
  })
}
