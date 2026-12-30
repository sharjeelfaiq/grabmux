import { readdirSync, renameSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { fakeEngine } from './fake-engine'
import { launchApp, newProfile } from './launch'
import { linkOf } from './fake-details'
import { pasteLink } from './paste'
import {
  menuLine,
  button,
  downloadButton,
  goHome,
  openSettings,
  panel,
  savedTiles,
  saveTo,
} from './screen'

// The real window and backend. Only yt-dlp is replaced, so YouTube is never contacted.
const LIST = 'PLkites_0000001'

let app: ElectronApplication
let page: Page
let folder: string
test.beforeEach(async () => {
  const programs = fakeEngine(join(newProfile(), 'engine'), {
    [LIST]: { title: 'Kites', listOf: 4 },
    works_00001: { title: 'Kites one' },
    works_00002: { title: 'Kites two' },
  })
  app = await launchApp(newProfile(), [], programs)
  page = await app.firstWindow()
  folder = newProfile()
  await saveTo(app, page, folder)
})
test.afterEach(() => app.close())

const rows = () => page.getByRole('list', { name: 'Videos of the list' }).getByRole('listitem')
const save = (videos: string) => button(page, `Download ${videos}`)
const openList = () => pasteLink(page, `https://www.youtube.com/playlist?list=${LIST}`)

test('marks saved videos in a list, also after the history was cleared', async () => {
  await openList()
  await expect(save('4 videos')).toBeEnabled()
  await expect(panel(page)).not.toContainText('Saved before')
  await button(page, 'None').click()
  await rows().nth(0).getByRole('checkbox').check()
  await rows().nth(1).getByRole('checkbox').check()
  await save('2 videos').click()
  await expect(await savedTiles(page)).toHaveCount(2)
  const inside = join(folder, 'Kites')
  const second = readdirSync(inside).find((name) => name.includes('works_00002'))!
  renameSync(join(inside, second), join(folder, 'moved.mp4'))

  await openList()
  await expect(save('2 videos')).toBeEnabled()
  await expect(rows().nth(0)).toContainText('Saved before')
  await expect(rows().nth(1)).toContainText('Saved before. The file was moved or deleted.')
  await expect(rows().nth(2)).not.toContainText('Saved before')
  await expect(rows().nth(0).getByRole('checkbox')).not.toBeChecked()
  await panel(page).getByRole('button', { name: 'All', exact: true }).click()
  await expect(save('4 videos')).toBeEnabled()
  await button(page, 'New ones').click()
  await expect(save('2 videos')).toBeEnabled()
  await button(page, 'Close').click()

  await button(page, 'More: All saved videos').click()
  await menuLine(page, 'Clear history').click()
  const dialog = page.getByRole('dialog', { name: 'Clear the history?' })
  await expect(dialog).toContainText('Grabmux still knows that you saved them')
  await dialog.getByRole('button', { name: 'Clear history' }).click()
  await expect(await savedTiles(page)).toHaveCount(0)
  await openList()
  await expect(panel(page)).toContainText('Saved before: 2 videos')
  await expect(save('2 videos')).toBeEnabled()

  // One link says where the file is, and can be saved again.
  await pasteLink(page, linkOf('works_00001'))
  const before = page.getByRole('region', { name: 'Saved before' })
  await expect(before).toContainText('You saved this video today')
  await expect(before).toContainText(inside)
  await expect(before.getByRole('button', { name: 'Show in folder' })).toBeVisible()
  await expect(downloadButton(page)).toBeEnabled()
  await button(page, 'Close').click()

  await openSettings(page, 'Lists', 'Videos you saved before')
  const memory = page.getByRole('region', { name: 'Videos you saved before' })
  await expect(memory).toContainText('Known now: 2 videos.')
  await button(page, 'Forget these videos').click()
  await expect(memory).toContainText('No such video is known now.')
  await expect(button(page, 'Forget these videos')).toBeDisabled()
  await goHome(page)
  await openList()
  await expect(save('4 videos')).toBeEnabled()
  await expect(panel(page)).not.toContainText('Saved before')
})
