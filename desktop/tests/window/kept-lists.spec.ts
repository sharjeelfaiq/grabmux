import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { fakeEngine, type Behaviour } from './fake-engine'
import { launchApp, newProfile } from './launch'
import { pasteLink } from './paste'
import { button, panel, savedTiles, saveTo, unfold } from './screen'

// The real window and backend. Only yt-dlp is replaced, so YouTube is never contacted.
const LIST = 'PLboats_0000001'
const playlist = `https://www.youtube.com/playlist?list=${LIST}`
const channel = 'https://www.youtube.com/@kites'
const old = Array.from({ length: 6 }, (_, place) => `works_0000${place + 1}`)
const kites = (...ids: string[]): Behaviour => ({
  title: 'Kites - Videos',
  channel: 'Kites',
  listOf: ids.length,
  firstIds: ids,
})
/** Grabmux looks at the clock every ten seconds. */
const SOON = { timeout: 25_000 }
const boats: Behaviour = { title: 'Boats', listOf: 3 }

let engine: string
let profile: string
let folder: string
let app: ElectronApplication
let page: Page

/** What YouTube has now. */
const site = (videos: Record<string, Behaviour>) => fakeEngine(engine, videos)
const asked = () =>
  readFileSync(join(engine, 'calls.txt'), 'utf8')
    .split('\n')
    .filter((line) => line.startsWith('list '))
async function open() {
  app = await launchApp(profile, [], site({ '@kites/videos': kites(...old), [LIST]: boats }))
  page = await app.firstWindow()
}
test.beforeEach(async () => {
  engine = join(newProfile(), 'engine')
  profile = newProfile()
  folder = newProfile()
  await open()
  await saveTo(app, page, folder)
})
test.afterEach(() => app.close())

const kept = () => page.getByRole('region', { name: 'Following' })
const row = (name: string) => kept().getByRole('listitem').filter({ hasText: name })
const ticks = () => page.getByRole('list', { name: 'Videos of the list' }).getByRole('checkbox')
async function follow(link: string, of = 'channel') {
  await pasteLink(page, link)
  await button(page, `Follow this ${of}`).click()
  await button(page, 'Follow').click()
  await expect(panel(page)).toContainText(`You follow this ${of}.`)
  await button(page, 'Close').click()
  await unfold(page, 'Following')
}

test('gets only the new videos of a channel, and only when asked', async () => {
  await follow(channel)
  await expect(row('Kites')).toContainText('Best quality (MP4), folder Kites')
  await app.close()
  await open()
  await unfold(page, 'Following')
  await expect(row('Kites')).toBeVisible()
  expect(asked()).toEqual(['list @kites/videos'])

  await button(page, 'Look for new videos: Kites').click()
  await expect(row('Kites')).toContainText(/Nothing new\. Grabmux looked today/)

  site({ '@kites/videos': kites('fresh_00001', 'fresh_00002', ...old) })
  await button(page, 'Look for new videos: Kites').click()
  await expect(row('Kites')).toContainText('2 new videos')
  expect(asked()).toHaveLength(3)
  expect(readdirSync(folder)).toEqual([])

  await button(page, 'Show 2 new videos: Kites').click()
  await expect(ticks()).toHaveCount(2)
  await ticks().nth(1).click()
  await button(page, 'Download 1 video').click()
  await expect(await savedTiles(page)).toHaveCount(1)
  expect(readdirSync(join(folder, 'Kites'))).toHaveLength(1)
  await unfold(page, 'Following')
  await expect(row('Kites')).toContainText('1 new video')

  await button(page, 'Show 1 new video: Kites').click()
  await button(page, 'Do not show these again').click()
  await expect(panel(page)).toHaveCount(0)
  await expect(row('Kites')).toContainText('Nothing new')
  // Showing them did not ask the site again.
  expect(asked()).toHaveLength(3)
})

test('looks in all lists, and marks one that is gone', async () => {
  await follow(channel)
  await follow(playlist, 'playlist')
  const readError = 'ERROR: [youtube:tab] x: YouTube said: The playlist is private.'
  site({ '@kites/videos': kites('fresh_00001', ...old), [LIST]: { readError } })
  await button(page, 'Look for new videos in all').click()
  await expect(row('Kites')).toContainText('1 new video')
  await expect(row('Boats')).toContainText('It was deleted, made private or renamed.')

  // The site is asked for proof, so nothing goes on without the user.
  const botCheck = 'ERROR: [youtube:tab] x: Sign in to confirm you’re not a bot.'
  site({ '@kites/videos': kites(...old), [LIST]: { readError: botCheck } })
  await button(page, 'Look for new videos in all').click()
  // Two lists are read before that.
  await expect(kept().getByRole('alert')).toContainText('not a bot', SOON)
  const before = asked().length
  site({ '@kites/videos': kites(...old), [LIST]: { ...boats, listOf: 5 } })
  await kept().getByRole('button', { name: 'Try again' }).click()
  await expect(row('Boats')).toContainText('2 new videos')
  await expect(row('Kites')).toContainText('Nothing new')
  await expect(kept().getByRole('alert')).toHaveCount(0)
  expect(asked()).toHaveLength(before + 2)
})

test('changes and removes a list without touching the files', async () => {
  await follow(channel)
  await button(page, 'Change: Kites').click()
  await page.getByLabel('Folder in the save folder').fill('Flying things')
  const qualities = panel(page).getByRole('combobox', { name: 'Quality' })
  await qualities.selectOption('Audio only')
  await button(page, 'Save choice').click()
  await expect(row('Kites')).toContainText(/^KitesAudio only.*, folder Flying things/)

  site({ '@kites/videos': kites('fresh_00001', ...old) })
  await button(page, 'Look for new videos: Kites').click()
  await button(page, 'Show 1 new video: Kites').click()
  await expect(panel(page)).toContainText('The files go into the folder Flying things.')
  await button(page, 'Download 1 video').click()
  await expect(await savedTiles(page)).toHaveCount(1)
  const files = readdirSync(join(folder, 'Flying things'))
  expect(files).toEqual([expect.stringMatching(/\.m4a$/)])

  await unfold(page, 'Following')
  await button(page, 'Change: Kites').click()
  await button(page, 'Remove list').click()
  await expect(page.getByRole('dialog', { name: 'Remove this list?' })).toContainText(
    'Your files and the history stay.',
  )
  await button(page, 'Remove the list').click()
  await expect(kept()).toContainText('Follow a channel, playlist or profile')
  await expect(await savedTiles(page)).toHaveCount(1)
  expect(readdirSync(join(folder, 'Flying things'))).toEqual(files)
})

test('saves the new videos of a channel by itself, also with a hidden window', async () => {
  await follow(channel)
  await button(page, 'Change: Kites').click()
  await expect(page.getByRole('radio', { name: 'Only when I ask' })).toBeChecked()
  await page.getByRole('radio', { name: 'Once a day' }).check({ force: true })
  await page.getByLabel('Look at this time').fill('07:30')
  await expect(panel(page)).toContainText('can be hidden beside the clock')
  await button(page, 'Save choice').click()
  // The first look finds out what is old.
  await expect(row('Kites')).toContainText(/New videos are saved by themselves\. .+ at 0?7:30/)
  expect(asked()).toHaveLength(2)

  site({ '@kites/videos': kites('fresh_00001', 'fresh_00002', ...old) })
  await app.evaluate(({ BrowserWindow }) => {
    BrowserWindow.getAllWindows()[0]!.hide()
    const real = Date.now
    Date.now = () => real() + 24 * 60 * 60 * 1000
  })
  const files = () => readdirSync(join(folder, 'Kites')).filter((name) => name.endsWith('.mp4'))
  await expect.poll(() => (existsSync(join(folder, 'Kites')) ? files().length : 0), SOON).toBe(2)
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.show())
  await expect(row('Kites')).toContainText('Nothing new')
  expect(asked()).toHaveLength(3)

  // More than ten are left to the user.
  // Every seventh is a private one.
  const many = Array.from({ length: 12 }, (_, place) => `many_${100000 + place}`)
  site({ '@kites/videos': kites(...many, 'fresh_00001', 'fresh_00002', ...old) })
  await button(page, 'Look for new videos: Kites').click()
  await expect(row('Kites')).toContainText('Choose which ones to save')
  await expect(button(page, 'Show 11 new videos: Kites')).toBeVisible()
  expect(files()).toHaveLength(2)

  await button(page, 'Pause: Kites').click()
  await expect(row('Kites')).toContainText('Saving by itself is paused.')
  await button(page, 'Go on by itself: Kites').click()
  await expect(row('Kites')).toContainText('Choose which ones to save')
})

test('follows a channel in three presses, with a time, a folder and a way back', async () => {
  await pasteLink(page, channel)
  await button(page, 'Follow this channel').click()
  await expect(page.getByRole('radio', { name: 'Only when I ask' })).toBeChecked()
  await expect(panel(page)).toContainText('Nothing is saved by itself.')
  await expect(page.getByLabel('Look at this time')).toHaveCount(0)
  // Nothing was followed yet, and the list is as it was.
  await button(page, 'Back').click()
  await expect(ticks()).toHaveCount(6)

  await button(page, 'Follow this channel').click()
  await page.getByRole('radio', { name: 'Once a week' }).check({ force: true })
  await button(page, 'Follow').click()
  await expect(panel(page)).toContainText('You follow this channel.')
  await expect(button(page, 'Follow this channel')).toHaveCount(0)
  await button(page, 'Close').click()
  await unfold(page, 'Following')
  await expect(row('Kites')).toContainText('New videos are saved by themselves.')
  await expect(row('Kites')).toContainText('folder Kites')

  await pasteLink(page, playlist)
  await button(page, 'Follow this playlist').click()
  await page.getByLabel('Folder in the save folder').fill('At sea')
  await button(page, 'Follow').click()
  await button(page, 'Close').click()
  await unfold(page, 'Following')
  await expect(row('Boats')).toContainText('folder At sea')
  await expect(row('Boats')).not.toContainText('saved by themselves')
})
