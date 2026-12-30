import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { fakeEngine } from './fake-engine'
import { launchApp, newProfile } from './launch'
import { linkField } from './paste'
import {
  menuLine,
  button,
  download,
  lastDownload,
  openPart,
  panel,
  savedTiles,
  saveTo,
  useMenu,
} from './screen'

// The real window and backend. Only yt-dlp is replaced.
const titles = ['Kites', 'Boats', 'Hills']
let programs: string
let profile: string
let folder: string
let app: ElectronApplication
let page: Page

test.beforeAll(() => {
  const videos = titles.map((title, index) => [`works_0000${index + 1}`, { title }])
  programs = fakeEngine(join(newProfile(), 'engine'), Object.fromEntries(videos))
})
test.beforeEach(async () => {
  profile = newProfile()
  folder = newProfile()
  app = await launchApp(profile, [], programs)
  page = await app.firstWindow()
  await saveTo(app, page, folder)
  for (const index of titles.keys()) {
    await download(page, `works_0000${index + 1}`)
    await expect(lastDownload(page)).toContainText('Saved and checked')
    await button(page, 'Close').click()
  }
  await openPart(page, 'Saved')
})
test.afterEach(() => app.close())

const line = () => page.getByRole('group', { name: 'Collections' })
const inLine = (name: string) => line().getByRole('button', { name, exact: true })
const tick = (name: string | RegExp) => panel(page).getByRole('checkbox', { name })
const newName = () => panel(page).getByRole('textbox', { name: 'Name of a new collection' })
/** Puts a video into a new collection, from the menu of the video. */
async function sort(title: string, name: string) {
  await useMenu(page, title, 'Collections')
  await newName().fill(name)
  await newName().press('Enter')
  await expect(tick(new RegExp(`^${name}`))).toBeChecked()
  await button(page, 'Done').click()
}

test('sorts videos into collections, and shows one with one press', async () => {
  // Nobody sees anything of it before they want it.
  await expect(line()).toHaveCount(0)
  await sort('Kites', 'Study')
  await expect(line().getByRole('button')).toHaveText(['Everything', 'Study'])
  await sort('Boats', 'Calm')
  await inLine('Study').click()
  await expect(await savedTiles(page)).toHaveCount(1)
  await expect(await savedTiles(page)).toContainText(['Kites'])
  await expect(page.getByText(/^1 file, /)).toBeVisible()

  // Several at once.
  await button(page, 'Edit collections').click()
  await panel(page)
    .getByRole('button', { name: /^Study/ })
    .click()
  await expect(panel(page).getByRole('checkbox')).toHaveCount(3)
  await panel(page).getByRole('searchbox').fill('hill')
  await expect(panel(page).getByRole('checkbox')).toHaveCount(1)
  await tick(/Hills/).check()
  await panel(page).getByRole('searchbox').fill('')
  await tick(/Boats/).check()
  await tick(/Kites/).uncheck()
  await expect(panel(page)).toContainText('2 videos chosen')
  await button(page, 'Save choice').click()
  await expect(await savedTiles(page)).toContainText(['Hills', 'Boats'])
  await expect(await savedTiles(page)).toHaveCount(2)

  // Watching goes only through this one.
  await button(page, 'Watch: Hills').click()
  await button(page, 'Next video').click()
  await expect(page.getByRole('main')).toContainText('Boats')
  await expect(button(page, 'Next video')).toBeDisabled()
  await button(page, 'Back').click()

  // The words are looked for in the open one, or in all.
  await linkField(page).fill('i')
  await expect(menuLine(page, 'Show 1 in Study')).toBeVisible()
  await menuLine(page, 'Show 1 in Study').click()
  await expect(await savedTiles(page)).toContainText(['Hills'])
  await expect(await savedTiles(page)).toHaveCount(1)
  await linkField(page).fill('i')
  await menuLine(page, 'Show 2 in Saved').click()
  await expect(await savedTiles(page)).toHaveCount(2)
  await expect(inLine('Everything')).toHaveAttribute('aria-pressed', 'true')

  // Everything is still there after a new start.
  await app.close()
  app = await launchApp(profile, [], programs)
  page = await app.firstWindow()
  await inLine('Study').click()
  await expect(await savedTiles(page)).toHaveCount(2)
})

test('renames, moves and removes a collection, and never a file', async () => {
  await sort('Kites', 'Study')
  await sort('Kites', 'Calm')
  await button(page, 'Edit collections').click()
  await panel(page).getByRole('button', { name: /^Calm/ }).click()
  const name = panel(page).getByRole('textbox', { name: 'Name', exact: true })
  await name.fill('study')
  await expect(panel(page).getByRole('alert')).toHaveText(
    'You have a collection with this name already.',
  )
  await expect(button(page, 'Save choice')).toBeDisabled()
  await name.fill('Evening')
  await button(page, 'Move up').click()
  await expect(button(page, 'Move up')).toBeDisabled()
  // The new name is still there, and Save choice keeps it.
  await button(page, 'Save choice').click()
  await expect(line().getByRole('button')).toHaveText(['Everything', 'Evening', 'Study'])

  await inLine('Evening').click()
  await button(page, 'Edit collections').click()
  await panel(page)
    .getByRole('button', { name: /^Evening/ })
    .click()
  await button(page, 'Remove collection').click()
  await expect(page.getByRole('dialog', { name: 'Remove this collection?' })).toContainText(
    'Its videos and files stay.',
  )
  await button(page, 'Remove the collection').click()
  await expect(panel(page).getByRole('button', { name: /^Evening/ })).toHaveCount(0)
  await button(page, 'Close').click()
  await expect(await savedTiles(page)).toHaveCount(3)
  expect(existsSync(join(folder, 'Kites [works_00001].mp4'))).toBe(true)
})

test('an empty collection offers to put videos in', async () => {
  await sort('Kites', 'Study')
  await inLine('Study').click()
  await useMenu(page, 'Kites', 'Collections')
  await tick(/^Study/).uncheck()
  await button(page, 'Done').click()
  await expect(page.getByText('Nothing is in this collection yet.')).toBeVisible()
  await button(page, 'Add videos').click()
  await tick(/Boats/).check()
  await button(page, 'Save choice').click()
  await expect(await savedTiles(page)).toContainText(['Boats'])
  // What is taken out of the list comes back to its collection.
  await useMenu(page, 'Boats', 'Remove from list')
  await expect(page.getByText('Nothing is in this collection yet.')).toBeVisible()
  await button(page, 'Undo').click()
  await expect(await savedTiles(page)).toContainText(['Boats'])
})
