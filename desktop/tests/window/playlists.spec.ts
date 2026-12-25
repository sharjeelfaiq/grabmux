import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { linkOf } from './fake-details'
import { fakeEngine } from './fake-engine'
import { launchApp, newProfile } from './launch'
import { linkField, pasteLink } from './paste'
import { button, panel, queueRows, savedTiles, saveTo } from './screen'

// The real window and backend. Only yt-dlp is replaced, so YouTube is never contacted.
const SHORT = 'PLshort_0000001'
const LONG = 'PLlong_00000001'
const EMPTY = 'PLempty_0000001'
const HIDDEN = 'PLhidden_000001'
const HALF = 'PLhalf_00000001'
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
    works_00001: { title: 'Kites 1' },
  })
})
test.beforeEach(async () => {
  app = await launchApp(newProfile(), [], programs)
  page = await app.firstWindow()
})
test.afterEach(() => app.close())

const list = () => page.getByRole('list', { name: 'Videos of the playlist' })
const ticks = () => list().getByRole('checkbox')
const add = (videos: string) => panel(page).getByRole('button', { name: `Add ${videos} to queue` })
const only = async (text: string) => {
  await page.getByLabel('Only these numbers').fill(text)
  await button(page, 'Only these').click()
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
  await expect(add('7 videos')).toBeEnabled()

  await button(page, 'None').click()
  await expect(add('0 videos')).toBeDisabled()
  await ticks().nth(1).check()
  await expect(add('1 video')).toBeEnabled()
  await only('6 to 8')
  await expect(add('2 videos')).toBeEnabled()
  await only('first')
  await expect(page.getByRole('alert')).toContainText('Write the numbers like 5 to 20')
  await button(page, 'All').click()
  await expect(add('7 videos')).toBeEnabled()

  await only('1, 3')
  await add('2 videos').click()
  await expect(panel(page)).toHaveCount(0)
  await expect(linkField(page)).toHaveValue('')
  await expect(queueRows(page)).toContainText(['Kites 1', 'Kites 3'])
  await button(page, 'Start queue').click()
  await expect(savedTiles(page)).toHaveCount(2)
})

test('shows a very long playlist without drawing all of it', async () => {
  await pasteLink(page, listLink(LONG))
  await expect(panel(page)).toContainText('3000 videos')
  await expect(page.getByText(/videos so far/)).toHaveCount(0)
  expect(await list().getByRole('listitem').count()).toBeLessThan(60)
  await expect(page.getByRole('alert')).toContainText('Up to 1000 videos')
  await expect(add('2572 videos')).toBeDisabled()

  await list().evaluate((element) => {
    const box = element.parentElement!
    box.scrollTop = box.scrollHeight
  })
  await expect(list().getByText('3000. Everything 3000')).toBeVisible()
  await only('2990-3000')
  await expect(add('10 videos')).toBeEnabled()
  await expect(ticks().last()).toBeChecked()
})

test('says that a playlist is empty, hidden or cut off', async () => {
  await pasteLink(page, listLink(EMPTY))
  await expect(panel(page)).toContainText('This playlist has no videos.')
  await expect(add('0 videos')).toBeDisabled()

  await pasteLink(page, listLink(HIDDEN))
  await expect(page.getByRole('alert')).toContainText('YouTube does not show this playlist')

  await pasteLink(page, listLink(HALF))
  await expect(page.getByRole('alert')).toContainText('The rest of this playlist')
  await expect(add('3 videos')).toBeEnabled()
})

test('offers the playlist beside a video that was opened in it', async () => {
  await pasteLink(page, `${linkOf('works_00001')}&list=${SHORT}&index=1`)
  await expect(panel(page)).toContainText('This video is part of a playlist.')
  await button(page, 'Show the playlist').click()
  await expect(ticks()).toHaveCount(7)
})
