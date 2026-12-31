import { existsSync, readdirSync, renameSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import type { HistoryList } from '../../../shared/src/api'
import { fakeEngine } from './fake-engine'
import { launchApp, newProfile } from './launch'
import { linkField } from './paste'
import {
  menuLine,
  button,
  download,
  lastDownload,
  openPart,
  savedTiles,
  saveTo,
  useMenu,
} from './screen'

// The real window and backend. Only yt-dlp and the Recycle Bin are replaced.
let programs: string
let folder: string
let app: ElectronApplication
let page: Page
test.beforeAll(() => {
  programs = fakeEngine(join(newProfile(), 'engine'), {
    works_00001: { title: 'First video' },
    works_00002: { title: 'Second video' },
  })
})
test.beforeEach(async () => {
  folder = newProfile()
  app = await launchApp(newProfile(), [], programs)
  page = await app.firstWindow()
  await saveTo(app, page, folder)
})
test.afterEach(() => app.close())

const tiles = () => savedTiles(page)
/** The one field of the app looks through the saved videos first. */
async function search(words: string) {
  await linkField(page).fill(words)
  await page.getByRole('menuitem', { name: /in Saved$/ }).click()
}
/** One press away, because most people never need it. */
async function choose(name: string) {
  await page.getByRole('button', { name: /^Order and site/ }).click()
  await page.getByRole('menuitemradio', { name }).click()
  await page.keyboard.press('Escape')
}

test('searches, filters and sorts a long history', async () => {
  const items = Array.from({ length: 30 }, (_, index) => ({
    ...{ id: 30 - index, title: `Kites ${30 - index}`, bytes: (index + 1) * 1024 ** 2 },
    ...{ videoId: index < 28 ? `kites_${index}` : `vimeo:${index}`, durationSeconds: 60 },
    ...{ quality: { kind: 'best' }, file: `C:\\${index}.mp4`, finishedAt: 1e12 - index * 1000 },
  })) satisfies HistoryList
  await app.evaluate(({ ipcMain }, items) => {
    ipcMain.removeHandler('history:get')
    ipcMain.handle('history:get', () => items)
  }, items)
  await page.reload()
  await expect((await tiles()).first()).toContainText('Kites 30')
  await expect(page.getByText('30 files, 465 MB')).toBeVisible()

  // Kites 2, 12 and 20 to 29, because each word may stand anywhere.
  await search('kites 2')
  await expect(linkField(page)).toHaveValue('')
  await expect(page.getByText('Titles with “kites 2”')).toBeVisible()
  await expect(await tiles()).toHaveCount(12)
  await choose('Vimeo')
  await expect(await tiles()).toContainText(['Kites 2'])
  await expect(page.getByText('1 file, 29 MB')).toBeVisible()
  // Nothing that was saved has these words, so only YouTube is left.
  await linkField(page).fill('boats')
  await expect(menuLine(page, 'Search YouTube')).toBeVisible()
  await expect(page.getByRole('menuitem', { name: /in Saved$/ })).toHaveCount(0)
  await linkField(page).fill('')
  await button(page, 'Show all').click()
  await choose('All sites')
  // How many of them are drawn depends on the height of the window.
  await expect(page.getByText('30 files, 465 MB')).toBeVisible()
  await choose('Largest first')
  await expect((await tiles()).first()).toContainText('Kites 1')
  await choose('Oldest first')
  const first = (await tiles()).first()
  await expect(first.getByRole('button', { name: 'Watch: Kites 1', exact: true })).toBeVisible()
  await expect((await tiles()).nth(1)).toContainText('Kites 2')
  // A new search begins with the usual order. This one finds 2, 12 and 20 to 29.
  await search('kites 2')
  await choose('Oldest first')
  await expect((await tiles()).nth(1)).toContainText('Kites 12')
})

test('deletes a file only after a question, and explains what it cannot delete', async () => {
  await app.evaluate(({ shell }) => {
    const { rm } = process.getBuiltinModule('node:fs/promises')
    shell.trashItem = (file) => rm(file)
  })
  for (const id of ['works_00001', 'works_00002']) {
    await download(page, id)
    await expect(lastDownload(page)).toContainText('Saved and checked')
    await button(page, 'Close').click()
  }
  await openPart(page, 'Saved')
  // A few videos need no order.
  await expect(page.getByRole('button', { name: /^Order and site/ })).toHaveCount(0)
  const file = join(folder, 'First video [works_00001].mp4')
  await useMenu(page, 'First video', 'Delete file')
  const dialog = page.getByRole('dialog', { name: 'Delete this file?' })
  await expect(dialog).toContainText(/First video \(\d.*\)/)
  await expect(dialog).toContainText('It goes to the Recycle Bin')
  await dialog.getByRole('button', { name: 'Keep the file' }).click()
  await expect(dialog).toHaveCount(0)
  expect(existsSync(file)).toBe(true)

  // It was moved while the question was open.
  await useMenu(page, 'First video', 'Delete file')
  renameSync(file, `${file}.moved`)
  await dialog.getByRole('button', { name: 'Delete the file' }).click()
  await expect(page.getByRole('alert')).toHaveText('The file was moved, renamed or deleted.')
  await expect(await tiles()).toHaveCount(2)

  await useMenu(page, 'Second video', 'Delete file')
  await dialog.getByRole('button', { name: 'Delete the file' }).click()
  await expect(await tiles()).toContainText(['First video'])
  await expect(await tiles()).toHaveCount(1)
  expect(readdirSync(folder)).toEqual(['First video [works_00001].mp4.moved'])
})
