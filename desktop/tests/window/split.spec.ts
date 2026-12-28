import { readdirSync, rmSync } from 'node:fs'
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
  option,
  panel,
  savedTiles,
  saveTo,
  useMenu,
} from './screen'

// The real window, backend and FFmpeg, with a video of three seconds. More is in tests/engine/split.test.ts.
let programs: string
let folder: string
let app: ElectronApplication
let page: Page
test.beforeAll(() => {
  programs = fakeEngine(join(newProfile(), 'engine'), {
    split_00001: {
      title: 'Kites',
      chapters: [
        { title: 'Take-off', start_time: 0, end_time: 1 },
        { title: 'Flight', start_time: 1, end_time: 2 },
        { title: 'Landing', start_time: 2, end_time: 3 },
      ],
    },
    plain_00001: { title: 'Plain' },
  })
})
test.beforeEach(async () => {
  folder = newProfile()
  app = await launchApp(newProfile(), [], programs)
  page = await app.firstWindow()
  await saveTo(app, page, folder)
})
test.afterEach(() => app.close())

const line = () => option(page, 'One file for each chapter')
const split = () => panel(page).getByRole('switch', { name: 'One file for each chapter' })
const tick = (name: string) => panel(page).getByRole('checkbox', { name: new RegExp(`^${name}`) })
const FOLDER = 'Kites [split_00001]'

test('saves one file for each chosen chapter, as one entry in the history', async () => {
  await pasteLink(page, linkOf('split_00001'))
  await (await line()).click()
  await split().click()
  await expect(panel(page)).toContainText('Saves 3 files.')
  for (const name of ['Take-off', 'Flight', 'Landing']) await tick(name).click()
  await expect(panel(page).getByRole('alert')).toHaveText('Choose at least one chapter.')
  await tick('Take-off').click()
  await tick('Landing').click()
  await expect(await line()).toContainText('2 files')
  await leaveOptions(page)
  await expect(downloadButton(page)).toContainText('Download 2 files')
  await downloadButton(page).click()
  await expect(lastDownload(page)).toContainText('2 files')
  expect(readdirSync(folder)).toEqual([FOLDER])
  expect(readdirSync(join(folder, FOLDER))).toEqual(['01 - Take-off.mp4', '03 - Landing.mp4'])

  const tile = await savedTiles(page)
  await expect(tile).toHaveCount(1)
  await expect(tile).toContainText('one file for each chapter, 2 files')
  rmSync(join(folder, FOLDER, '01 - Take-off.mp4'))
  await app.evaluate(({ shell }) => {
    const record = globalThis as { opened?: string[] }
    record.opened = []
    shell.openPath = (file) => {
      record.opened!.push(file)
      return Promise.resolve('')
    }
  })
  // The first one that is still there.
  await useMenu(page, 'Kites', 'Open in another app')
  await button(page, 'Show files: Kites').click()
  await expect(tile.first()).toContainText('Take-off (missing)')
  await button(page, 'Open file: Landing').click()
  const landing = join(folder, FOLDER, '03 - Landing.mp4')
  await expect
    .poll(() => app.evaluate(() => (globalThis as { opened?: string[] }).opened))
    .toEqual([landing, landing])
})

test('splits only the sound, and keeps the whole of it', async () => {
  await pasteLink(page, linkOf('split_00001'))
  await panel(page).getByText('Audio only', { exact: true }).click()
  await expect(await line()).toContainText('Off')
  await (await line()).click()
  await expect(panel(page).getByRole('radio')).toHaveCount(0)
  await split().click()
  await tick('Keep the whole video too').click()
  await leaveOptions(page)
  await downloadButton(page).click()
  await expect(lastDownload(page)).toContainText('4 files')
  expect(readdirSync(join(folder, FOLDER))).toHaveLength(4)
})

test('is not there for a video without chapters', async () => {
  await pasteLink(page, linkOf('plain_00001'))
  await expect(await option(page, 'Only a part')).toBeVisible()
  await expect(await line()).toHaveCount(0)
})
