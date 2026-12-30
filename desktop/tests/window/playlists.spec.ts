import { readdirSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { linkOf } from './fake-details'
import { fakeEngine } from './fake-engine'
import { launchApp, newProfile } from './launch'
import { linkField, pasteLink } from './paste'
import {
  menuLine,
  addToQueue,
  button,
  now,
  panel,
  queueRows,
  savedTiles,
  saveTo,
  queueButton,
  openPart,
  openQuality,
  useMenu,
} from './screen'

// The real window and backend. Only yt-dlp is replaced, so YouTube is never contacted.
const SHORT = 'PLshort_0000001'
const LONG = 'PLlong_00000001'
const EMPTY = 'PLempty_0000001'
const HIDDEN = 'PLhidden_000001'
const HALF = 'PLhalf_00000001'
const HANGS = 'PLhangs_0000001'
const PARTLY = 'PLpartly_000001'
const listLink = (id: string) => `https://www.youtube.com/playlist?list=${id}&si=who-shared-it`

let programs: string
let app: ElectronApplication
let page: Page
test.beforeAll(() => {
  programs = fakeEngine(join(newProfile(), 'engine'), {
    [SHORT]: { title: 'Kites', listOf: 8 },
    [LONG]: { title: 'Everything', listOf: 3000 },
    [EMPTY]: { title: 'Nothing yet', listOf: 0 },
    [HIDDEN]: { readError: 'ERROR: [youtube:tab] x: YouTube said: The playlist does not exist.' },
    [HALF]: { title: 'Half', listOf: 3, listError: 'ERROR: Unable to download API page' },
    [HANGS]: {
      title: 'Slow kites',
      listOf: 3,
      firstIds: ['hangs_00001', 'hangs_00002', 'hangs_00003'],
    },
    [PARTLY]: {
      title: 'Two kinds',
      listOf: 3,
      firstIds: ['works_00001', 'hangs_00001', 'hangs_00002'],
    },
    works_00001: { title: 'Kites 1' },
    works_00002: { title: 'Kites 2' },
    works_00003: { title: 'Kites 3' },
    hangs_00001: { download: 'hang' },
    hangs_00002: { download: 'hang' },
    hangs_00003: { download: 'hang' },
  })
})
async function open(profile: string): Promise<void> {
  app = await launchApp(profile, [], programs)
  page = await app.firstWindow()
  // Yes, Grabmux may close while it saves a video.
  await app.evaluate(({ dialog }) => {
    dialog.showMessageBox = () => Promise.resolve({ response: 1, checkboxChecked: false })
  })
}
test.beforeEach(() => open(newProfile()))
test.afterEach(() => app.close())

const list = () => page.getByRole('list', { name: 'Videos of the list' })
const ticks = () => list().getByRole('checkbox')
const save = (videos: string) =>
  panel(page).getByRole('button', { name: `Download ${videos}`, exact: true })
const group = (name: string | RegExp = /kites$/i) => page.getByRole('listitem', { name })
const videosOf = (name: string) =>
  page.getByRole('list', { name: `Videos of ${name}` }).getByRole('listitem')
const showMore = async () => {
  const more = button(page, 'Filter and order')
  if ((await more.getAttribute('aria-expanded')) === 'false') await more.click()
}
const only = async (text: string) => {
  await showMore()
  await page.getByLabel('Only these numbers').fill(text)
  await button(page, 'Tick these').click()
}

test('shows a playlist, and adds the ticked videos to the queue', async () => {
  await saveTo(app, page, newProfile())
  await pasteLink(page, listLink(SHORT))
  await expect(panel(page).getByRole('heading', { name: 'Kites' })).toBeVisible()
  await expect(panel(page)).toContainText('Sample channel, 8 videos')
  await expect(list().getByRole('listitem')).toHaveCount(8)
  await expect(list().getByRole('listitem').first()).toContainText('1. Kites 11:01')
  // Nobody can save the seventh.
  await expect(ticks()).toHaveCount(7)
  await expect(list().getByRole('listitem').nth(6)).toContainText('Private or removed')
  await expect(save('7 videos')).toBeEnabled()

  await button(page, 'None').click()
  await expect(save('0 videos')).toBeDisabled()
  await ticks().nth(1).check()
  await expect(save('1 video')).toBeEnabled()
  await only('6 to 8')
  await expect(save('2 videos')).toBeEnabled()
  await only('first')
  await expect(page.getByRole('alert')).toContainText('Write the numbers like 5 to 20')
  await button(page, 'All').click()
  await expect(save('7 videos')).toBeEnabled()

  await only('1, 3')
  await queueButton(page).click()
  await expect(panel(page)).toHaveCount(0)
  await expect(linkField(page)).toHaveValue('')
  await expect(group()).toContainText('2 waiting')
  await button(page, 'Show 2 videos').click()
  await expect(videosOf('Kites')).toContainText(['Kites 1', 'Kites 3'])
  await button(page, 'Start: Kites').click()
  await expect(await savedTiles(page)).toHaveCount(2)
  // Nothing of it is left to say.
  await expect(group()).toHaveCount(0)
})

test('saves a playlist into its own folder, with one quality and with numbers', async () => {
  const folder = newProfile()
  await saveTo(app, page, folder)
  await pasteLink(page, listLink(SHORT))
  await expect(save('7 videos')).toBeEnabled()
  // Seven videos of about a minute.
  await expect(panel(page)).toContainText(/Roughly 1\d\d MB, or much more/)
  await openQuality(page)
  await panel(page).getByRole('combobox', { name: 'Quality' }).selectOption('480')
  await expect(panel(page)).toContainText(/Roughly \d\d MB\./)
  await showMore()
  await page.getByLabel('Number the files in the order of the playlist').check()
  await only('2 to 3')
  await save('2 videos').click()
  await expect(await savedTiles(page)).toHaveCount(2)
  expect(readdirSync(folder)).toEqual(['Kites'])
  expect(readdirSync(join(folder, 'Kites'))).toEqual([
    expect.stringMatching(/^2 - /),
    expect.stringMatching(/^3 - /),
  ])
})

test('pauses, moves, changes and removes a playlist as a whole', async () => {
  await saveTo(app, page, newProfile())
  await addToQueue(page, 'works_00001')
  await pasteLink(page, listLink(HANGS))
  await save('3 videos').click()
  await expect(group()).toContainText('1 being saved, 2 waiting')
  await button(page, 'Pause: Slow kites').click()
  await expect(group()).toContainText(/^(?!.*being saved).*3 waiting/)
  await expect(now(page)).toHaveCount(0)

  await expect(queueRows(page).first()).toContainText('Kites 1')
  await useMenu(page, 'Slow kites', 'Move up')
  await expect(menuLine(page, 'Move up: Slow kites')).toBeDisabled()
  await expect(queueRows(page).first()).toContainText('Slow kites')

  // The menu is still open after the move.
  await menuLine(page, 'Change quality: Slow kites').click()
  await panel(page).getByRole('combobox', { name: 'Quality' }).selectOption('mp3-high')
  await button(page, 'Save choice').click()
  await expect(group()).toContainText('Audio only (MP3, high)')
  await expect(queueRows(page).last()).toContainText('Best quality')

  await button(page, 'Start: Slow kites').click()
  await expect(group()).toContainText('1 being saved, 2 waiting')
  await button(page, 'More: Slow kites').click()
  await menuLine(page, 'Remove all: Slow kites').click()
  await expect(group('Slow kites')).toHaveCount(0)
  await expect(page.getByText('Removed from the queue: Slow kites')).toBeVisible()
  await button(page, 'Undo').click()
  await expect(group()).toContainText('1 being saved, 2 waiting')
})

test('waits after a restart, and goes on where it was', async () => {
  const profile = newProfile()
  await app.close()
  await open(profile)
  await saveTo(app, page, newProfile())
  await pasteLink(page, listLink(PARTLY))
  await save('3 videos').click()
  await expect(group('Two kinds')).toContainText('1 saved, 1 being saved, 1 waiting')
  await app.close()
  await open(profile)
  await openPart(page, 'Downloading')
  await expect(group('Two kinds')).toContainText('1 saved, 2 waiting')
  await expect(now(page)).toHaveCount(0)
  await button(page, 'Start: Two kinds').click()
  await expect(group('Two kinds')).toContainText('1 saved, 1 being saved, 1 waiting')
})

test('shows a very long playlist without drawing all of it', async () => {
  await pasteLink(page, listLink(LONG))
  await expect(panel(page)).toContainText('3000 videos')
  await expect(page.getByText(/videos so far/)).toHaveCount(0)
  expect(await list().getByRole('listitem').count()).toBeLessThan(60)
  await expect(page.getByRole('alert').first()).toContainText('Up to 1000 videos')
  await expect(save('2572 videos')).toBeDisabled()

  await list().evaluate((element) => {
    const box = element.parentElement!
    box.scrollTop = box.scrollHeight
  })
  await expect(list().getByText('3000. Everything 3000')).toBeVisible()
  await only('2990-3000')
  await expect(save('10 videos')).toBeEnabled()
  await expect(ticks().last()).toBeChecked()
})

test('says that a playlist is empty, hidden or cut off', async () => {
  await pasteLink(page, listLink(EMPTY))
  await expect(panel(page)).toContainText('This playlist has no videos.')
  await expect(save('0 videos')).toBeDisabled()

  await pasteLink(page, listLink(HIDDEN))
  await expect(page.getByRole('alert')).toContainText('YouTube does not show this playlist')

  await pasteLink(page, listLink(HALF))
  await expect(page.getByRole('alert')).toContainText('The rest of this playlist')
  await expect(save('3 videos')).toBeEnabled()
})

test('offers the playlist beside a video that was opened in it', async () => {
  await pasteLink(page, `${linkOf('works_00001')}&list=${SHORT}&index=1`)
  await expect(panel(page)).toContainText('This video is part of a playlist.')
  await button(page, 'Show the playlist').click()
  await expect(ticks()).toHaveCount(7)
})

test('installs an update for a list, and only then reads it again', async () => {
  await app.evaluate(({ ipcMain }) => {
    let isInstalled = false
    const failure = { kind: 'extraction', log: null, engineUpdate: 'available' }
    const list = { title: 'Kites', owner: null, count: 0, entries: [], isCutOff: false }
    ipcMain.removeHandler('list:open')
    ipcMain.handle('list:open', () =>
      isInstalled ? { status: 'ok', ...list, isComplete: true } : { status: 'failed', failure },
    )
    ipcMain.removeHandler('engines:install')
    ipcMain.handle('engines:install', async () => {
      await new Promise((done) => setTimeout(done, 300))
      isInstalled = true
      return { engines: [], checkedAt: null, problem: null }
    })
  })
  await pasteLink(page, listLink(SHORT))
  await button(page, 'Install update and try again').click()
  await expect(panel(page)).toContainText('Grabmux tests the update, then goes on.')
  await expect(panel(page).getByRole('heading', { name: 'Kites', exact: true })).toBeVisible()
  await expect(panel(page).getByRole('alert')).toHaveCount(0)
})
