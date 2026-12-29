import { readdirSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { fakeEngine } from './fake-engine'
import { launchApp, newProfile } from './launch'
import { linkField, pasteLink } from './paste'
import { button, panel, queueRows, savedTiles, saveTo, queueButton } from './screen'

// The real window and backend. Only yt-dlp is replaced, so YouTube is never contacted.
const LIST = 'PLkites_0000001'
const channelLink = (name: string) => `https://www.youtube.com/${name}?si=who-shared-it`

let programs: string
let app: ElectronApplication
let page: Page
test.beforeAll(() => {
  const large = { title: 'Kites - Videos', channel: 'Kites' }
  programs = fakeEngine(join(newProfile(), 'engine'), {
    '@kites/videos': { ...large, listOf: 900 },
    '@kites/shorts': { ...large, title: 'Kites - Shorts', listOf: 3 },
    '@kites/playlists': { ...large, title: 'Kites - Playlists', playlists: [LIST] },
    [LIST]: { title: 'Kites at sea', listOf: 4 },
    // Without Shorts, and without videos.
    '@boats/videos': { title: 'Boats - Videos', channel: 'Boats', listOf: 12 },
    '@talks/streams': { title: 'Talks - Live', channel: 'Talks', listOf: 2 },
    '@empty': { title: 'Empty', channel: 'Empty', listOf: 0 },
  })
})
test.beforeEach(async () => {
  app = await launchApp(newProfile(), [], programs)
  page = await app.firstWindow()
})
test.afterEach(() => app.close())

const heading = (name: string) => panel(page).getByRole('heading', { name, exact: true })
const parts = () => page.getByRole('radiogroup', { name: 'Parts of the channel' })
const ticks = () => page.getByRole('list', { name: 'Videos of the list' }).getByRole('checkbox')
const save = (videos: string) => button(page, `Download ${videos}`)

test('shows the parts of a large channel, and asks before it saves very many', async () => {
  await pasteLink(page, channelLink('@kites'))
  await expect(heading('Kites')).toBeVisible()
  await expect(parts().getByRole('radio')).toHaveCount(3)
  await expect(parts()).toHaveText('VideosShortsPlaylists')
  await expect(parts().getByRole('radio', { name: 'Videos' })).toBeChecked()
  await expect(panel(page)).toContainText('900 videos')
  // The newest ones, without the seventh, which nobody can save.
  await expect(save('10 videos')).toBeEnabled()
  await expect(ticks().nth(9)).toBeChecked()
  await ticks().nth(9).scrollIntoViewIfNeeded()
  await expect(ticks().nth(10)).not.toBeChecked()
  await button(page, 'Newest 50').click()
  await expect(save('50 videos')).toBeEnabled()

  await button(page, 'All').click()
  await queueButton(page).click()
  await expect(page.getByRole('alert')).toContainText(
    /^772 videos can take many hours\. Roughly .* Go on\?$/,
  )
  await expect(queueRows(page)).toHaveCount(0)
  await button(page, 'Choose fewer').click()
  await expect(save('772 videos')).toBeEnabled()
  await queueButton(page).click()
  await button(page, 'Yes, add 772 videos').click()
  await expect(panel(page)).toHaveCount(0)
  await expect(page.getByRole('listitem', { name: 'Kites' })).toContainText('772 waiting')
})

test('saves Shorts into a folder with the name of the channel', async () => {
  const folder = newProfile()
  await saveTo(app, page, folder)
  await pasteLink(page, channelLink('@kites'))
  await parts().getByRole('radio', { name: 'Shorts' }).check()
  await expect(panel(page)).toContainText('3 videos')
  await expect(heading('Kites')).toBeVisible()
  await expect(panel(page)).toContainText('a folder with the name of the channel')
  await save('3 videos').click()
  await expect(await savedTiles(page)).toHaveCount(3)
  expect(readdirSync(folder)).toEqual(['Kites'])
  expect(readdirSync(join(folder, 'Kites'))).toHaveLength(3)
})

test('opens a playlist of the channel, and goes back', async () => {
  await pasteLink(page, channelLink('@kites/playlists'))
  await expect(parts().getByRole('radio', { name: 'Playlists' })).toBeChecked()
  await expect(panel(page)).toContainText('1 playlist')
  await expect(page.getByRole('button', { name: /^Download/ })).toHaveCount(0)
  await button(page, 'Kites at sea').click()
  await expect(heading('Kites at sea')).toBeVisible()
  await expect(save('4 videos')).toBeEnabled()
  await button(page, 'Back to the playlists').click()
  await expect(button(page, 'Kites at sea')).toBeVisible()
})

test('opens a typed channel only when its name is finished', async () => {
  await linkField(page).pressSequentially('https://www.youtube.com/@boats')
  await expect(panel(page)).toHaveCount(0)
  await page.keyboard.press('Enter')
  await expect(heading('Boats')).toBeVisible()
})

test('shows only what a channel has', async () => {
  await pasteLink(page, channelLink('@boats'))
  await expect(save('10 videos')).toBeEnabled()
  await expect(parts()).toHaveCount(0)

  await pasteLink(page, channelLink('@talks'))
  await expect(heading('Talks')).toBeVisible()
  await expect(save('2 videos')).toBeEnabled()

  await pasteLink(page, channelLink('@empty'))
  await expect(panel(page)).toContainText('This channel has no videos.')
  await expect(save('0 videos')).toBeDisabled()
  await expect(linkField(page)).toHaveValue(/@empty/)
})
