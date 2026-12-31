import { expect, type ElectronApplication, type Page } from '@playwright/test'
import type { SettingsGroup } from '../../../shared/src/ui/settings/settings-choices'
import { linkOf } from './fake-details'
import { pasteLink } from './paste'

// Where the tests find things in the window. Each name of the design stands here once.

/** What opens for a pasted link, and every question that Grabmux asks. */
export const panel = (page: Page) => page.getByRole('dialog')
export const videoTitle = (page: Page) =>
  panel(page).getByRole('region', { name: 'Video', exact: true }).getByRole('heading')
export const downloadButton = (page: Page) => panel(page).getByRole('button', { name: /^Download/ })
export const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
/** A line of a menu that is open. */
export const menuLine = (page: Page, name: string) =>
  page.getByRole('menuitem', { name, exact: true })
export const closePanel = (page: Page) => button(page, 'Close').last().click()

/** What went wrong, with its next steps. */
export const problemOf = (page: Page) => page.getByRole('region', { name: 'Problem', exact: true })
/** The video that is being saved, and how the last one ended. */
export const now = (page: Page) => page.getByRole('region', { name: 'Downloading now' })
export const lastDownload = (page: Page) => page.getByRole('region', { name: 'Last download' })

/** The videos that wait or could not be saved. */
export const queueRows = (page: Page) =>
  page
    .getByRole('list', { name: /^Videos (in the queue|that were not saved)$/ })
    .getByRole('listitem')

/** The parts of the app, in the title bar. */
export const partButton = (page: Page, part: 'Saved' | 'Downloading') =>
  page
    .getByRole('navigation', { name: 'Your videos' })
    .getByRole('button', { name: new RegExp(`^${part}`) })
export const openPart = (page: Page, part: 'Saved' | 'Downloading') =>
  partButton(page, part).click()

const tiles = (page: Page) =>
  page.getByRole('list', { name: 'Saved videos', exact: true }).getByRole('listitem')
/** Goes there first, because what is being downloaded has a page of its own. */
export async function savedTiles(page: Page) {
  // A download that has just been started closes its panel and opens its own page first.
  await expect(panel(page)).toHaveCount(0)
  // Before anything was saved there are no parts.
  if (await partButton(page, 'Saved').isVisible()) await openPart(page, 'Saved')
  return tiles(page)
}

/** Unfolds one of the lines on the page Downloading. */
export async function unfold(page: Page, name: string) {
  const list = page.getByRole('region', { name, exact: true })
  if (!(await list.isVisible())) await openPart(page, 'Downloading')
  const line = list.getByRole('button', { name: new RegExp(`^${name}`) }).first()
  if ((await line.getAttribute('aria-expanded')) === 'false') await line.click()
  return list
}

/** In the panel of a video. While something is being saved, it is the only button. */
export const queueButton = (page: Page) =>
  panel(page).getByRole('button', { name: /^(Later: )?Add to queue$/ })

/** Goes to the lines behind Options, from the panel of a video or from one of their pages. */
export async function showOptions(page: Page): Promise<void> {
  if (await page.getByRole('dialog', { name: 'Options' }).isVisible()) return
  if (await button(page, 'Back').isVisible()) await button(page, 'Back').click()
  else
    await panel(page)
      .getByRole('button', { name: /^Options/ })
      .click()
}
/** One of these lines, which says what is chosen there. */
export async function option(page: Page, name: string) {
  await showOptions(page)
  return panel(page).getByRole('button', { name: new RegExp(`^${name}`) })
}
export const openOption = async (page: Page, name: string) => (await option(page, name)).click()
/** Goes back to the panel of the video. */
export async function leaveOptions(page: Page): Promise<void> {
  await expect(panel(page)).toBeVisible()
  while (await button(page, 'Back').isVisible()) await button(page, 'Back').click()
}

export const changeFolder = (page: Page) => page.getByRole('button', { name: /Change folder$/ })
export const saveFolder = (page: Page) => page.getByRole('group', { name: 'Save folder' }).last()

/** The log and the ways to report, below a message. */
export const openReport = (page: Page) => button(page, 'Log and report').click()

/** Answers the Windows folder picker. Null means that the user closed it. */
export const answerPicker = (app: ElectronApplication, folder: string | null) =>
  app.evaluate(({ dialog }, folder) => {
    dialog.showOpenDialog = () =>
      Promise.resolve({ canceled: !folder, filePaths: folder ? [folder] : [] })
  }, folder)

/** Never the user's own Downloads folder. */
export async function saveTo(app: ElectronApplication, page: Page, folder: string): Promise<void> {
  await answerPicker(app, folder)
  await changeFolder(page).click()
  await expect(saveFolder(page)).toContainText(folder)
}

/** Opens a group, and unfolds these of its lines. */
export async function openSettings(
  page: Page,
  group: SettingsGroup,
  ...lines: string[]
): Promise<void> {
  const groups = page.getByRole('navigation', { name: 'Settings' })
  if ((await groups.count()) === 0) await button(page, 'Settings').click()
  await groups.getByRole('button', { name: group }).click()
  for (const name of lines) {
    const line = page.getByRole('region', { name, exact: true }).locator('[aria-expanded]').first()
    if ((await line.getAttribute('aria-expanded')) === 'false') await line.click()
  }
}
export const goHome = (page: Page) => button(page, 'Grabmux, home').click()

export async function download(page: Page, id: string): Promise<void> {
  await pasteLink(page, linkOf(id))
  await downloadButton(page).click()
}

export async function addToQueue(page: Page, ...ids: string[]): Promise<void> {
  for (const id of ids) {
    await pasteLink(page, linkOf(id))
    await queueButton(page).click()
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

/** What is seldom needed is in a menu of its own, and some of it one level deeper. */
export async function useMenu(page: Page, title: string, ...entries: string[]): Promise<void> {
  await button(page, `More: ${title}`).click()
  for (const entry of entries) await menuLine(page, `${entry}: ${title}`).click()
}

export async function changeAll(page: Page): Promise<void> {
  await button(page, 'More: All waiting videos').click()
  await menuLine(page, 'Change all waiting videos').click()
}

/** How all videos of a list are saved. */
export const openQuality = (page: Page) =>
  panel(page)
    .getByRole('button', { name: /^Quality/ })
    .click()
