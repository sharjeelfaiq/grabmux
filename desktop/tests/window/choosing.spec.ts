import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { fakeEngine, type Behaviour } from './fake-engine'
import { launchApp, newProfile } from './launch'
import {
  button,
  download,
  lastDownload,
  openPart,
  panel,
  saveTo,
  savedTiles,
  useMenu,
} from './screen'

// Several saved videos at once (GM-308), with the mouse and with the keyboard.
const videos: Record<string, Behaviour> = {
  works_00001: { title: 'First video' },
  works_00002: { title: 'Second video' },
  works_00003: { title: 'Third video' },
  fails_00001: { title: 'Refused video', download: { error: 'ERROR: HTTP Error 403: Forbidden' } },
}
let folder: string
let app: ElectronApplication
let page: Page
const press = (name: string) => button(page, name).click()
const pathOf = (title: string, id: number) => join(folder, `${title} video [works_0000${id}].mp4`)
const line = () => page.getByRole('group', { name: 'Chosen videos' })
const act = (name: string) => line().getByRole('button', { name, exact: true }).click()
const tick = (title: string) => page.getByRole('checkbox', { name: `Choose: ${title} video` })
const chosen = () => page.getByRole('checkbox', { name: /^Choose: /, checked: true })
const opened = () => app.evaluate(() => (globalThis as { opened?: string[] }).opened)

test.beforeEach(async () => {
  folder = newProfile()
  app = await launchApp(newProfile(), [], fakeEngine(join(newProfile(), 'engine'), videos))
  page = await app.firstWindow()
  await saveTo(app, page, folder)
  // Newest first, so the list begins with the one that failed.
  for (const id of ['works_00003', 'works_00002', 'works_00001']) {
    await download(page, id)
    await expect(lastDownload(page)).toContainText('Saved and checked')
    await press('Close')
  }
  await openPart(page, 'Saved')
  // Notes what Windows would do, and does nothing.
  await app.evaluate(({ BrowserWindow, shell }) => {
    const opened: string[] = []
    Object.assign(globalThis, { opened })
    shell.showItemInFolder = (file) => void opened.push(`show ${file}`)
    BrowserWindow.getAllWindows()[0]!.webContents.startDrag = ({ files }) =>
      void opened.push(`drag ${files?.join(' + ')}`)
  })
})
test.afterEach(() => app.close())

test('chooses with Ctrl, Shift and Ctrl+A, and ends with Escape', async () => {
  await button(page, 'Watch: First video').click({ modifiers: ['Control'] })
  await expect(line()).toContainText(/^1 chosen, \d/)
  // From now on a plain click chooses too, and plays nothing.
  await tick('Third').click()
  await expect(line()).toContainText('2 chosen')
  await expect(page.getByRole('main').locator('video')).toHaveCount(0)
  await tick('Third').click()
  await tick('First').click()
  // The last one that was taken out ends it.
  await expect(line()).toHaveCount(0)

  await button(page, 'Watch: First video').click({ modifiers: ['Control'] })
  await tick('Third').click({ modifiers: ['Shift'] })
  await expect(chosen()).toHaveCount(3)
  await expect(line().getByRole('button', { name: 'Choose all' })).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(line()).toHaveCount(0)
  await page.keyboard.press('Control+a')
  await expect(chosen()).toHaveCount(3)
  await act('Cancel')
  await expect(button(page, 'Watch: First video')).toBeVisible()
})

test('goes the second way, with the menu and the keyboard only', async () => {
  await useMenu(page, 'Second video', 'Select')
  await expect(tick('Second')).toBeFocused()
  await expect(tick('Second')).toBeChecked()
  await page.keyboard.press('Tab')
  await expect(tick('Third')).toBeFocused()
  await page.keyboard.press('Space')
  await expect(line()).toContainText('2 chosen')
  await act('Choose all')
  await expect(line()).toContainText('3 chosen')
})

test('shows, drags and sorts all that are chosen', async () => {
  await button(page, 'Watch: First video').click({ modifiers: ['Control'] })
  await tick('Second').click()
  await act('Show in folder')
  await expect.poll(opened).toEqual([`show ${pathOf('First', 1)}`])
  await tick('Second').dispatchEvent('dragstart')
  const both = `${pathOf('First', 1)} + ${pathOf('Second', 2)}`
  await expect.poll(async () => (await opened())!.at(-1)).toBe(`drag ${both}`)
  // One that is not chosen goes alone.
  await tick('Third').dispatchEvent('dragstart')
  await expect.poll(async () => (await opened())!.at(-1)).toBe(`drag ${pathOf('Third', 3)}`)

  await act('Collections')
  await expect(panel(page)).toContainText('2 videos')
  await panel(page)
    .getByRole('checkbox', { name: /^Favourites/ })
    .click()
  await expect(panel(page).getByRole('checkbox', { name: /^Favourites/ })).toBeChecked()
  await press('Done')
  await expect(line()).toContainText('2 chosen')
  await act('Cancel')
  await expect(page.getByRole('button', { name: /^Watch: .*, favourite/ })).toHaveCount(2)
})

test('removes all with one Undo, and deletes after one question', async () => {
  await download(page, 'fails_00001')
  await openPart(page, 'Saved')
  await expect(await savedTiles(page)).toHaveCount(4)
  await page.keyboard.press('Control+a')
  await expect(line()).toContainText('4 chosen')
  await expect(line()).toContainText('1 of them can only be removed from the list.')
  await act('Remove from list')
  await expect(page.getByText(/^Removed from the history: 4 videos/)).toBeVisible()
  await expect(line()).toHaveCount(0)
  await press('Undo')
  await expect(await savedTiles(page)).toHaveCount(4)

  await button(page, 'Watch: First video').click({ modifiers: ['Control'] })
  await tick('Second').click()
  await act('Delete files')
  await expect(panel(page)).toContainText('Delete these 2 files?')
  await expect(panel(page)).toContainText(/2 videos \(2 files, /)
  await press('Delete the files')
  await expect(await savedTiles(page)).toHaveCount(2)
  await expect(line()).toHaveCount(0)
  expect([1, 2].map((id) => existsSync(pathOf(id === 1 ? 'First' : 'Second', id)))).toEqual([
    false,
    false,
  ])
  expect(existsSync(pathOf('Third', 3))).toBe(true)
})
