import { existsSync, readdirSync, renameSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import type { HistoryList } from '../../../shared/src/api'
import { fakeEngine } from './fake-engine'
import { launchApp, newProfile } from './launch'
import { button, download, lastDownload, savedTiles, saveTo, useMenu } from './screen'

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
const search = () => page.getByRole('searchbox', { name: 'Search saved videos' })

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
  await expect(tiles().first()).toContainText('Kites 30')
  await expect(page.getByText('30 files, 465 MB')).toBeVisible()

  // Kites 2, 12 and 20 to 29, because each word may stand anywhere.
  await search().fill('kites 2')
  await expect(tiles()).toHaveCount(12)
  await page.getByRole('combobox', { name: 'Site' }).selectOption('Vimeo')
  await expect(tiles()).toContainText(['Kites 2'])
  await expect(page.getByText('1 file, 29 MB')).toBeVisible()
  await search().fill('boats')
  await expect(page.getByText('Nothing that you saved matches this search.')).toBeVisible()
  await search().fill('')
  await page.getByRole('combobox', { name: 'Site' }).selectOption('All sites')
  await page.getByRole('combobox', { name: 'Order' }).selectOption('Largest first')
  await expect(tiles().first()).toContainText('Kites 1')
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
  // A few videos need no search.
  await expect(search()).toHaveCount(0)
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
  await expect(tiles()).toHaveCount(2)

  await useMenu(page, 'Second video', 'Delete file')
  await dialog.getByRole('button', { name: 'Delete the file' }).click()
  await expect(tiles()).toContainText(['First video'])
  await expect(tiles()).toHaveCount(1)
  expect(readdirSync(folder)).toEqual(['First video [works_00001].mp4.moved'])
})
