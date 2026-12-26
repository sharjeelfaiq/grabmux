import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { fakeEngine, sampleText } from './fake-engine'
import { launchApp, newProfile } from './launch'
import { pasteLink } from './paste'
import { button, panel, savedTiles, saveTo } from './screen'

// The real window and backend. Only yt-dlp is replaced, so YouTube is never contacted. The videos of
// a list appeared one day apart, and each is a second longer than the one before.
const LIST = 'PLkites_0000001'
const today = new Date().toISOString().slice(0, 10).replaceAll('-', '')

let engine: string
let programs: string
let app: ElectronApplication
let page: Page
test.beforeAll(() => {
  engine = join(newProfile(), 'engine')
  programs = fakeEngine(engine, {
    [LIST]: { title: 'Kites', listOf: 200 },
    '@kites/shorts': {
      title: 'Kites - Shorts',
      channel: 'Kites',
      listOf: 5,
      isSilent: true,
      firstIds: ['new_0000001', 'old_0000001', 'gone_000001', 'new_0000002', 'old_0000002'],
    },
    '@boats/shorts': {
      title: 'Boats - Shorts',
      channel: 'Boats',
      listOf: 3,
      isSilent: true,
      firstIds: ['blocked_001', 'after_00001', 'after_00002'],
    },
    new_0000001: { publishedOn: today },
    new_0000002: { publishedOn: today },
    old_0000001: { publishedOn: '20200101' },
    old_0000002: { publishedOn: '20200101' },
    gone_000001: { readError: 'ERROR: [youtube] x: Video unavailable' },
    blocked_001: { readError: sampleText('bot-check.txt') },
  })
})
test.beforeEach(async () => {
  app = await launchApp(newProfile(), [], programs)
  page = await app.firstWindow()
})
test.afterEach(() => app.close())

const rows = () => page.getByRole('list', { name: 'Videos of the list' }).getByRole('listitem')
const save = (videos: string) => button(page, `Download ${videos}`)
const status = (text: string) => panel(page).getByRole('status').filter({ hasText: text })
const calls = () => readFileSync(join(engine, 'calls.txt'), 'utf8')

test('narrows a list by words, length and date, and clears all of it', async () => {
  await pasteLink(page, `https://www.youtube.com/playlist?list=${LIST}`)
  await expect(save('172 videos')).toBeEnabled()
  await button(page, 'Filter and order').click()

  await page.getByLabel('Words in the title').fill('KITES 12')
  // 12 and 120 to 129, without 126.
  await expect(status('10 videos match')).toBeVisible()
  await expect(rows()).toHaveCount(10)
  await expect(save('10 videos')).toBeEnabled()
  await expect(rows().first()).toContainText('12. Kites 12')

  await page.getByLabel('Shortest, in minutes').fill('3:05')
  await page.getByLabel('Longest, in minutes').fill('soon')
  await expect(panel(page).getByRole('alert')).toContainText('Write a length in minutes')
  await expect(status('4 videos match')).toBeVisible()
  await page.getByLabel('Longest, in minutes').fill('3.1')
  await expect(status('1 video matches')).toBeVisible()
  await expect(rows()).toHaveText([/^125\. Kites 125/])

  await button(page, 'Clear filter').click()
  await expect(page.getByLabel('Words in the title')).toHaveValue('')
  await expect(save('172 videos')).toBeEnabled()
  await page.getByLabel('Date').selectOption('Last 7 days')
  await expect(status('6 videos match')).toBeVisible()
  await page.getByLabel('Words in the title').fill('boats')
  await expect(panel(page)).toContainText('No video matches.')
  await expect(save('0 videos')).toBeDisabled()
})

test('saves a list in reverse, with the numbers of that order', async () => {
  const folder = newProfile()
  await saveTo(app, page, folder)
  await pasteLink(page, `https://www.youtube.com/playlist?list=${LIST}`)
  await button(page, 'Filter and order').click()
  await page.getByRole('combobox', { name: 'Order' }).selectOption('Last ones first')
  await expect(rows().first()).toContainText('1. Kites 200')
  await page.getByRole('checkbox', { name: /the last of the playlist first/ }).check()
  await page.getByLabel('Only these numbers').fill('1-2')
  await button(page, 'Tick these').click()
  await save('2 videos').click()
  await expect(await savedTiles(page)).toHaveCount(2)
  const [kites] = readdirSync(folder)
  const files = readdirSync(join(folder, kites!))
  expect(files.map((name) => name.slice(0, 4))).toEqual(['1 - ', '2 - '])
})

test('reads the dates that a list does not tell, when the user wants it', async () => {
  await pasteLink(page, 'https://www.youtube.com/@kites/shorts')
  await expect(save('5 videos')).toBeEnabled()
  await button(page, 'Filter and order').click()
  await page.getByLabel('Date').selectOption('Last 30 days')
  await expect(panel(page)).toContainText('does not tell the date of 5 videos')
  expect(calls()).not.toContain('read new_0000001')
  await button(page, 'Read 5 videos').click()
  await expect(save('2 videos')).toBeEnabled({ timeout: 20_000 })
  await expect(panel(page)).toContainText('does not tell the date: 1 video.')
  await expect(rows()).toHaveText([/^1\./, /^4\./])
  // Another date would stop the reading before the last video.
  await expect(status('read...')).toHaveCount(0)
  await page.getByLabel('Date').selectOption('In 2020')
  await expect(rows()).toHaveText([/^2\./, /^5\./])
})

test('stops reading when the site asks for a check', async () => {
  await pasteLink(page, 'https://www.youtube.com/@boats/shorts')
  await button(page, 'Filter and order').click()
  await page.getByLabel('Longest, in minutes').fill('1')
  await button(page, 'Read 3 videos').click()
  // A slow PC needs some seconds to start the program that reads.
  const check = panel(page).getByRole('heading', { name: /YouTube/ })
  await expect(check).toBeVisible({ timeout: 20_000 })
  await expect(button(page, 'Read 3 videos')).toHaveCount(0)
  expect(calls()).toContain('read blocked_001')
  expect(calls()).not.toContain('read after')
})
