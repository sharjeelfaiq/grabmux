import { readdirSync, renameSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { linkOf } from './fake-details'
import { fakeEngine } from './fake-engine'
import { launchApp, newProfile } from './launch'
import { pasteLink } from './paste'
import {
  button,
  downloadButton,
  lastDownload,
  leaveOptions,
  openPart,
  option,
  panel,
  queueButton,
  queueRows,
  savedTiles,
  saveTo,
  useMenu,
} from './screen'

// The real window and backend. Only yt-dlp is replaced.
let programs: string
let profile: string
let folder: string
let app: ElectronApplication
let page: Page
test.beforeAll(() => {
  programs = fakeEngine(join(newProfile(), 'engine'), {
    works_00001: { title: 'First video' },
    works_00002: { title: 'Second video' },
  })
})
const open = async () => {
  app = await launchApp(profile, [], programs)
  page = await app.firstWindow()
}
test.beforeEach(async () => {
  profile = newProfile()
  folder = newProfile()
  await open()
  await saveTo(app, page, folder)
})
test.afterEach(() => app.close())

const name = () => page.getByRole('dialog').getByRole('textbox', { name: 'Name' })
/** Without what is kept so that a download can go on where it stopped. */
const files = () => readdirSync(folder).filter((file) => !file.startsWith('.grabmux-'))

test('saves a video under the name that was typed, and finds it by both', async () => {
  await pasteLink(page, linkOf('works_00001'))
  await (await option(page, 'Name')).click()
  await expect(name()).toHaveValue('First video')
  await name().fill('Our trip: day 1')
  await expect(panel(page)).toContainText('Name of the file: Our trip day 1 [works_00001]')
  await button(page, 'Undo changes').click()
  await expect(name()).toHaveValue('First video')
  await name().fill('Our trip: day 1')
  await leaveOptions(page)
  await downloadButton(page).click()
  await expect(lastDownload(page)).toContainText('Our trip: day 1')
  await expect(lastDownload(page)).toContainText('Saved and checked')
  expect(files()).toEqual(['Our trip day 1 [works_00001].mp4'])
  await button(page, 'Close').click()
  await app.close()
  await open()
  await expect(await savedTiles(page)).toContainText(['Our trip: day 1'])
})

test('keeps the name in the queue, also after a restart', async () => {
  await pasteLink(page, linkOf('works_00002'))
  await (await option(page, 'Name')).click()
  await name().fill('Our trip')
  await leaveOptions(page)
  await queueButton(page).click()
  await expect(queueRows(page)).toContainText(['Our trip'])
  await app.close()
  await open()
  await openPart(page, 'Downloading')
  await expect(queueRows(page)).toContainText(['Our trip'])
  await button(page, 'Start all').click()
  await expect(await savedTiles(page)).toContainText(['Our trip'])
  expect(files()).toEqual(['Our trip [works_00002].mp4'])
})

test('gives a saved video another name', async () => {
  await pasteLink(page, linkOf('works_00001'))
  await downloadButton(page).click()
  await expect(lastDownload(page)).toContainText('Saved and checked')
  await button(page, 'Close').click()
  await savedTiles(page)
  await useMenu(page, 'First video', 'Change name')
  const dialog = page.getByRole('dialog', { name: 'Change name' })
  await expect(name()).toBeFocused()
  await name().fill('Our trip')
  await name().press('Enter')
  await expect(dialog).toHaveCount(0)
  await expect(await savedTiles(page)).toContainText(['Our trip'])
  expect(files()).toEqual(['Our trip [works_00001].mp4'])

  // The question stays, with the reason.
  await useMenu(page, 'Our trip', 'Change name')
  await expect(dialog).toContainText('On the site it is called: First video')
  renameSync(join(folder, 'Our trip [works_00001].mp4'), join(folder, 'moved.mp4'))
  await name().fill('Holiday')
  await dialog.getByRole('button', { name: 'Change name' }).click()
  await expect(dialog.getByRole('alert')).toHaveText('The file was moved, renamed or deleted.')
  await dialog.getByRole('button', { name: 'Cancel' }).click()
  await expect(dialog).toHaveCount(0)
  expect(files()).toEqual(['moved.mp4'])
})
