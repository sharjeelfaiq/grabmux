import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { fakeEngine } from './fake-engine'
import { launchApp, newProfile } from './launch'
import { pasteLink } from './paste'
import { button, downloadButton, lastDownload, panel, savedTiles, saveTo } from './screen'

// The real window and backend. Only yt-dlp is replaced, so Vimeo and Dailymotion are never contacted.
const ids = [1, 2, 3].map((place) => `90000000${place}`)
const vimeo = (title: string) => ({ sample: 'vimeo.json', title })

let engine: string
let programs: string
let profile: string
let app: ElectronApplication
let page: Page
test.beforeAll(() => {
  engine = join(newProfile(), 'engine')
  programs = fakeEngine(engine, {
    'channels/kites': { title: 'Kites of the week', listOf: 3, firstIds: ids },
    'user/kites': { title: 'Kite Club', listOf: 2, firstIds: ['x9kite1', 'x9kite2'] },
    'showcase/locked': {
      readError: 'ERROR: [vimeo:album] 1: This album is protected by a password',
    },
    'gone/videos': { readError: 'ERROR: [vimeo:user] gone: HTTP Error 404: Not Found' },
    [ids[0]!]: vimeo('Red kite'),
    [ids[1]!]: vimeo('Blue kite'),
    x9kite1: { sample: 'dailymotion.json', title: 'Evening kite' },
    '910000001': { ...vimeo('Secret kite'), password: 'red "kite" 7' },
  })
})
test.beforeEach(async () => {
  profile = newProfile()
  app = await launchApp(profile, [], programs)
  page = await app.firstWindow()
})
test.afterEach(() => app.close())

const calls = () => readFileSync(join(engine, 'calls.txt'), 'utf8').trim().split('\n')

test('asks for the password of a video, uses it once and saves the video', async () => {
  const folder = newProfile()
  await saveTo(app, page, folder)
  await pasteLink(page, 'https://vimeo.com/910000001')
  await expect(panel(page)).toContainText('This video has a password')
  const field = page.getByLabel('Password of the video')
  await expect(field).toBeFocused()
  await expect(field).toHaveAttribute('type', 'password')
  await expect(button(page, 'Read the video')).toBeDisabled()

  await field.fill('blue')
  await button(page, 'Read the video').click()
  await expect(panel(page)).toContainText('This password was not accepted')
  await expect(field).toHaveValue('')
  await field.fill('red "kite" 7')
  await field.press('Enter')
  await expect(panel(page)).toContainText('on Vimeo')
  const reads = calls().filter((call) => call.startsWith('read')).length
  await downloadButton(page).click()
  await expect(lastDownload(page)).toContainText('Saved and checked')
  // The download goes on with what was read, so nobody is asked again.
  expect(calls().filter((call) => call.startsWith('read'))).toHaveLength(reads)
  expect(readdirSync(folder)).toEqual(['Secret kite [910000001].mp4'])
  const files = readdirSync(profile, { recursive: true, withFileTypes: true })
  for (const file of files.filter((one) => one.isFile() && /\.(db|log|txt|json)/.test(one.name))) {
    expect(readFileSync(join(file.parentPath, file.name), 'latin1')).not.toContain('"kite" 7')
  }
})

test('saves from lists of both sites, with their own words', async () => {
  const folder = newProfile()
  await saveTo(app, page, folder)
  await pasteLink(page, 'https://vimeo.com/channels/kites')
  await expect(panel(page).getByRole('heading', { name: 'Kites of the week' })).toBeVisible()
  await expect(panel(page)).toContainText('a folder with the name of the collection')
  const rows = page.getByRole('list', { name: 'Videos of the list' }).getByRole('listitem')
  await expect(rows.locator('.aspect-video')).toHaveCount(0)
  await rows.nth(2).getByRole('checkbox').click()
  await button(page, 'Download 2 videos').click()
  await expect(await savedTiles(page)).toHaveCount(2)
  expect(readdirSync(join(folder, 'Kites of the week'))).toHaveLength(2)

  await pasteLink(page, 'https://www.dailymotion.com/kites')
  await expect(panel(page).getByRole('heading', { name: 'Kite Club' })).toBeVisible()
  await rows.nth(1).getByRole('checkbox').click()
  await button(page, 'Download 1 video').click()
  await expect(await savedTiles(page)).toHaveCount(3)
})

test('gives the reason for what stays out', async () => {
  for (const [link, words] of [
    ['https://vimeo.com/showcase/locked', 'This collection has a password.'],
    ['https://vimeo.com/gone', 'This profile is private or gone.'],
  ] as const) {
    await pasteLink(page, link)
    await expect(panel(page)).toContainText(words)
    await button(page, 'Close').click()
  }
  const before = calls()
  for (const [link, words] of [
    ['https://vimeo.com/ondemand/kites', 'Vimeo sells or rents'],
    ['https://www.dailymotion.com/video/kABCdefGHIjklMNOpqr', 'Grabmux saves only public videos.'],
  ] as const) {
    await pasteLink(page, link)
    await expect(page.getByRole('alert')).toContainText(words)
  }
  expect(calls()).toEqual(before)
})
