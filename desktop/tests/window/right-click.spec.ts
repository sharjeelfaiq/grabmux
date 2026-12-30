import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Locator, type Page } from '@playwright/test'
import { fakeEngine } from './fake-engine'
import { launchApp, newProfile } from './launch'
import { linkField } from './paste'
import {
  addToQueue,
  button,
  download,
  lastDownload,
  menuLine,
  openPart,
  openSettings,
  panel,
  queueRows,
  saveTo,
  savedTiles,
} from './screen'

// The right mouse button and the key for menus. What the menus have is in the tests of their pages.
const videos = {
  works_00001: { title: 'Kites' },
  works_00002: { title: 'Boats' },
  works_00003: { title: 'Hills' },
  works_00004: { title: 'Trains' },
}
let app: ElectronApplication
let page: Page
/** The lines of Windows' own menu, which is not really shown. */
const offered = () => app.evaluate(() => (globalThis as { offered?: string[] }).offered)

test.beforeEach(async () => {
  app = await launchApp(newProfile(), [], fakeEngine(join(newProfile(), 'engine'), videos))
  page = await app.firstWindow()
  await app.evaluate(({ Menu }) => {
    Menu.prototype.popup = function () {
      Object.assign(globalThis, { offered: this.items.map(({ label }) => label), menu: this })
    }
  })
  await saveTo(app, page, newProfile())
})
test.afterEach(() => app.close())

const menu = (name: string) => page.getByRole('menu', { name, exact: true })

/** Its corner is where the mouse is, or its other side, where the window ends. */
async function rightClick(place: Locator, name: string) {
  await place.scrollIntoViewIfNeeded()
  const { x, y, width, height } = (await place.boundingBox())!
  const [left, top] = [x + width / 3, y + height / 2]
  await page.mouse.click(left, top, { button: 'right' })
  await expect(menu(name)).toBeVisible()
  const box = (await menu(name).locator('xpath=ancestor::*[@popover]').boundingBox())!
  expect(Math.min(Math.abs(box.x - left), Math.abs(box.x + box.width - left))).toBeLessThan(2)
  expect(box.y).toBeGreaterThanOrEqual(0)
  expect(box.y + box.height).toBeLessThanOrEqual(await page.evaluate(() => innerHeight))
}

test('opens the menu of a video at the mouse', async () => {
  await download(page, 'works_00001')
  await expect(lastDownload(page)).toContainText('Saved and checked')
  await rightClick(lastDownload(page).getByRole('heading'), 'More: Kites')
  await expect(menuLine(page, 'Open in another app')).toBeVisible()
  await page.keyboard.press('Escape')

  await addToQueue(page, 'works_00002', 'works_00003')
  await openPart(page, 'Downloading')
  await rightClick(queueRows(page).last(), 'More: Hills')
  // The arrows go on from there.
  await page.keyboard.press('ArrowDown')
  await expect(menu('More: Hills').locator('button:enabled').first()).toBeFocused()
  // Its three dots open it at their own place again.
  await page.keyboard.press('Escape')
  await button(page, 'More: Hills').click()
  const dots = (await button(page, 'More: Hills').boundingBox())!
  const box = (await menu('More: Hills').locator('xpath=ancestor::*[@popover]').boundingBox())!
  expect(Math.abs(box.x + box.width - dots.x - dots.width)).toBeLessThan(2)
  await page.keyboard.press('Escape')

  const tile = (await savedTiles(page)).first()
  await rightClick(tile, 'More: Kites')
  // A right click beside it closes it.
  await page.mouse.click(5, 300, { button: 'right' })
  await expect(menu('More: Kites')).toBeHidden()

  // The same menu for a video that was found, but there it cannot be chosen.
  await linkField(page).fill('kite')
  const found = page.getByRole('menuitem', { name: 'Watch: Kites' })
  await rightClick(found, 'More: Kites')
  await expect(menuLine(page, 'Select: Kites')).toHaveCount(0)
  await menuLine(page, 'Change name: Kites').click()
  await expect(panel(page)).toContainText('Change name')
  expect(await offered()).toBeUndefined()
})

test('opens it with the keys for what has the focus', async () => {
  await download(page, 'works_00001')
  await openPart(page, 'Saved')
  const picture = button(page, 'Watch: Kites')
  for (const key of ['Shift+F10', 'ContextMenu']) {
    await picture.focus()
    await page.keyboard.press(key)
    await expect(menu('More: Kites').getByRole('menuitem').first()).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(menu('More: Kites')).toBeHidden()
    await expect(picture).toBeFocused()
  }
})

test('keeps what is chosen, and offers what the dark bar offers', async () => {
  for (const [id, count] of [
    ['works_00001', 1],
    ['works_00002', 2],
    ['works_00003', 3],
  ] as const) {
    await download(page, id)
    await expect(await savedTiles(page)).toHaveCount(count)
  }
  const chosen = () => page.getByRole('checkbox', { name: /^Choose: /, checked: true })
  const tick = (title: string) => page.getByRole('checkbox', { name: `Choose: ${title}` })
  await button(page, 'Watch: Kites').click({ modifiers: ['Control'] })
  await tick('Boats').check()
  await tick('Boats').click({ button: 'right' })
  await expect(chosen()).toHaveCount(2)
  const bar = page.getByRole('group', { name: 'Chosen videos' })
  const lines = page.getByRole('menu', { name: /^More: 2 chosen/ }).getByRole('menuitem')
  await expect(lines).toHaveText([
    ...['Show in folder', 'Send to phone', 'Choose all', 'Cancel'],
    ...['Collections', 'Remove from list', 'Delete files'],
  ])
  await expect(bar.getByRole('button')).toHaveCount(7)
  await lines.getByText('Delete files').click()
  await expect(panel(page)).toContainText('Delete these 2 files?')
  await page.keyboard.press('Escape')

  // On another one, only that one is chosen, as in the folders of Windows.
  await tick('Hills').click({ button: 'right' })
  await expect(chosen()).toHaveCount(1)
  await expect(tick('Hills')).toBeChecked()
  await expect(page.getByRole('menu', { name: /^More: 1 chosen/ })).toBeVisible()
})

test('offers the menu of Windows in a field and for marked words', async () => {
  const use = (label: string) =>
    app.evaluate(({ BrowserWindow }, label) => {
      const { menu } = globalThis as unknown as { menu: Electron.Menu }
      const window = BrowserWindow.getAllWindows()[0]!
      menu.items.find((item) => item.label === label)!.click({}, window, window.webContents)
    }, label)
  // Windows allows it only while there is something on the clipboard, which the tests leave alone.
  await app.evaluate(({ BrowserWindow }) => {
    const page = BrowserWindow.getAllWindows()[0]!.webContents
    page.prependListener('context-menu', (_event, { isEditable, editFlags }) => {
      editFlags.canPaste = isEditable
    })
  })
  await linkField(page).fill('kites')
  await linkField(page).click({ button: 'right' })
  await expect.poll(offered).toContain('Paste')
  expect(await offered()).not.toContain('Cut')
  await use('Select all')
  await linkField(page).click({ button: 'right' })
  await expect.poll(offered).toEqual(['Cut', 'Copy', 'Paste', 'Select all'])
  // The field hears the same as after Ctrl and V. The real clipboard belongs to whoever runs the tests.
  await linkField(page).evaluate((field) => {
    const hear = (event: Event) => {
      event.preventDefault()
      field.dataset['heard'] = event.type
    }
    field.addEventListener('paste', hear, { once: true })
  })
  await use('Paste')
  await expect(linkField(page)).toHaveAttribute('data-heard', 'paste')
  await linkField(page).fill('')

  await openSettings(page, 'App')
  const heading = page.getByRole('main').getByText('Theme', { exact: true }).first()
  const forget = () => app.evaluate(() => void Object.assign(globalThis, { offered: undefined }))
  await forget()
  await heading.click({ button: 'right' })
  await page.waitForTimeout(300)
  expect(await offered()).toBeUndefined()
  await heading.evaluate((words) => getSelection()!.selectAllChildren(words))
  await heading.click({ button: 'right', position: { x: 8, y: 8 } })
  await expect.poll(offered).toEqual(['Copy'])
})
