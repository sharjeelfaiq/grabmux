import { expect, type ElectronApplication, type Page } from '@playwright/test'
import type { SettingsGroup } from '../../../shared/src/ui/settings-choices'
import { linkOf } from './fake-details'
import { pasteLink } from './paste'

// Where the tests find things in the window. Each name of the design stands here once.

/** What opens for a pasted link, and every question that Grabmux asks. */
export const panel = (page: Page) => page.getByRole('dialog')
export const videoTitle = (page: Page) =>
  panel(page).getByRole('region', { name: 'Video', exact: true }).getByRole('heading')
export const downloadButton = (page: Page) => panel(page).getByRole('button', { name: /^Download/ })
export const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
export const closePanel = (page: Page) => button(page, 'Close').last().click()

/** The video that is being saved, and how the last one ended. */
export const now = (page: Page) => page.getByRole('region', { name: 'Downloading now' })
export const lastDownload = (page: Page) => page.getByRole('region', { name: 'Last download' })

/** The videos that wait or could not be saved. */
export const queueRows = (page: Page) =>
  page.getByRole('list', { name: 'Videos in the queue' }).getByRole('listitem')
export const savedTiles = (page: Page) =>
  page.getByRole('list', { name: 'Saved videos' }).getByRole('listitem')

export const saveFolder = (page: Page) => page.getByRole('group', { name: 'Save folder' }).last()

/** Answers the Windows folder picker. Null means that the user closed it. */
export const answerPicker = (app: ElectronApplication, folder: string | null) =>
  app.evaluate(({ dialog }, folder) => {
    dialog.showOpenDialog = () =>
      Promise.resolve({ canceled: !folder, filePaths: folder ? [folder] : [] })
  }, folder)

/** Never the user's own Downloads folder. */
export async function saveTo(app: ElectronApplication, page: Page, folder: string): Promise<void> {
  await answerPicker(app, folder)
  await button(page, 'Change folder').click()
  await expect(saveFolder(page)).toContainText(folder)
}

export async function openSettings(page: Page, group: SettingsGroup): Promise<void> {
  const groups = page.getByRole('navigation', { name: 'Settings' })
  if ((await groups.count()) === 0) await button(page, 'Settings').click()
  await groups.getByRole('button', { name: group }).click()
}
export const goHome = (page: Page) => button(page, 'Grabmux, home').click()

export async function download(page: Page, id: string): Promise<void> {
  await pasteLink(page, linkOf(id))
  await downloadButton(page).click()
}

export async function addToQueue(page: Page, ...ids: string[]): Promise<void> {
  for (const id of ids) {
    await pasteLink(page, linkOf(id))
    await button(page, 'Add to queue').click()
    await expect(panel(page)).toHaveCount(0)
  }
}

export async function stop(
  page: Page,
  title: string,
  files: 'Stop and delete files' | 'Stop and keep files' = 'Stop and delete files',
): Promise<void> {
  // Before the download has begun there are no files, and Grabmux does not ask about them.
  await expect(page.getByText('Getting ready')).toHaveCount(0)
  await button(page, `Cancel: ${title}`).click()
  await button(page, files).click()
}

/** What is seldom needed is in a menu of its own. */
export async function useMenu(page: Page, title: string, entry: string): Promise<void> {
  await button(page, `More: ${title}`).click()
  await button(page, `${entry}: ${title}`).click()
}
