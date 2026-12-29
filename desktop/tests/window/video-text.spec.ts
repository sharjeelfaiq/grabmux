import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { linkOf } from './fake-details'
import { fakeEngine } from './fake-engine'
import { launchApp, newProfile } from './launch'
import { pasteLink } from './paste'
import {
  menuLine,
  button,
  closePanel,
  download,
  panel,
  savedTiles,
  saveTo,
  useMenu,
} from './screen'

// The real window and backend. Only yt-dlp, the clipboard and the picker of Windows are replaced.

const srt = [
  '1\n00:00:00,500 --> 00:00:01,000\nThe red kites are back.',
  '2\n00:00:01,000 --> 00:00:01,400\nThey nest in oaks.',
  '3\n00:01:30,000 --> 00:01:33,000\nA kite <b>needs</b> wind.\n',
].join('\n\n')
let app: ElectronApplication
let page: Page
let folder: string

test.beforeEach(async () => {
  const profile = newProfile()
  folder = newProfile()
  const programs = fakeEngine(join(profile, 'fake'), {
    says_000001: {
      title: 'Kites',
      subtitles: { en: srt, de: 'Hallo', fr: null },
      automaticCaptions: { 'en-orig': 'hello' },
    },
    silent_0001: { title: 'Quiet hills' },
  })
  app = await launchApp(profile, [], programs)
  page = await app.firstWindow()
  await saveTo(app, page, folder)
})
test.afterEach(() => app.close())

const text = () => panel(page).getByRole('list', { name: 'Text' }).getByRole('listitem')
const search = () => panel(page).getByRole('searchbox', { name: 'Search the text' })
const language = () => panel(page).getByRole('combobox', { name: 'Language' })
/** Never touches the real clipboard. */
const watchClipboard = () =>
  app.evaluate(({ clipboard }) => {
    clipboard.writeText = async (text) => void Object.assign(globalThis, { copied: text })
  })
const copied = () => app.evaluate(() => (globalThis as { copied?: string }).copied)

test('shows what is said before anything is saved', async () => {
  await watchClipboard()
  await pasteLink(page, linkOf('says_000001'))
  await button(page, 'Read the text').click()
  await expect(text()).toHaveText([
    '0:00The red kites are back. They nest in oaks.',
    '1:30A kite needs wind.',
  ])
  // There is no file to play yet.
  await expect(panel(page).getByRole('button', { name: /^Watch from/ })).toHaveCount(0)

  await search().fill('KITE')
  await expect(panel(page).locator('mark')).toHaveText(['kite', 'kite'])
  // Also in the dark design, where a browser would write it in black.
  await page.emulateMedia({ colorScheme: 'dark' })
  await expect(panel(page).locator('mark').first()).toHaveCSS('color', 'rgb(244, 246, 242)')
  await search().fill('wind')
  await expect(text()).toHaveCount(1)
  await expect(panel(page).getByRole('status')).toHaveText('1 place with these words')
  await button(page, 'Copy 1 place').click()
  await expect(panel(page).getByRole('status')).toHaveText('Copied')
  expect(await copied()).toBe('A kite needs wind.\n')
  await search().fill('owl')
  await expect(panel(page).getByRole('status')).toHaveText('No place with these words')
  await expect(button(page, 'Copy 0 places')).toBeDisabled()
  await search().fill('')
  await button(page, 'Copy text').click()
  await expect
    .poll(copied)
    .toBe('The red kites are back. They nest in oaks.\n\nA kite needs wind.\n')

  await language().selectOption('English (automatic)')
  await expect(text()).toHaveText(['0:00hello'])
  await expect(panel(page)).toContainText('they can have mistakes')
  // One that the site does not give out leaves the way to the others open.
  await language().selectOption('French')
  await expect(panel(page).getByRole('alert')).toContainText('too often')
  await expect(button(page, 'Try again')).toBeVisible()
  await language().selectOption('German')
  await expect(text()).toHaveText(['0:00Hallo'])
  await expect(panel(page)).not.toContainText('mistakes')

  // Back leads to the video, which can still be saved.
  await button(page, 'Back').click()
  await expect(panel(page).getByRole('button', { name: /^Download/ })).toBeVisible()
  await closePanel(page)
  await expect(panel(page)).toHaveCount(0)
  expect(readdirSync(folder)).toEqual([])
})

test('saves the text as a file', async () => {
  await pasteLink(page, linkOf('says_000001'))
  await button(page, 'Read the text').click()
  const file = join(folder, 'chosen.txt')
  await app.evaluate(({ dialog }, file) => {
    dialog.showSaveDialog = ((_window: unknown, options: { defaultPath: string }) => {
      Object.assign(globalThis, { offered: options.defaultPath })
      return Promise.resolve({ canceled: false, filePath: file })
    }) as unknown as typeof dialog.showSaveDialog
  }, file)
  await button(page, 'Save as text file').click()
  await expect(panel(page).getByRole('status')).toHaveText('Saved as a text file')
  expect(readFileSync(file, 'utf8')).toContain('They nest in oaks.\n\nA kite')
  const offered = await app.evaluate(() => (globalThis as { offered?: string }).offered)
  expect(offered).toMatch(/Kites \(English\)\.txt$/)
})

test('a time plays the saved video from there', async () => {
  await download(page, 'says_000001')
  await expect(await savedTiles(page)).toHaveCount(1)
  await useMenu(page, 'Kites', 'Read the text')
  await expect(text()).toHaveCount(2)
  await button(page, 'Watch from 0:00').click()
  await expect(panel(page)).toHaveCount(0)
  const watch = page.getByRole('main', { name: 'Watch' })
  await expect(watch.getByRole('heading')).toHaveText('Kites')
  const player = watch.locator('video')
  const state = () =>
    player.evaluate((one) => [
      (one as HTMLVideoElement).paused,
      (one as HTMLVideoElement).currentTime,
    ])
  await expect.poll(async () => (await state())[1]).toBeGreaterThanOrEqual(0.5)

  // While reading, the player waits.
  await button(page, 'Options').click()
  await menuLine(page, 'Read the text').click()
  await expect(text()).toHaveCount(2)
  await expect.poll(async () => (await state())[0]).toBe(true)
  await panel(page).press('ArrowDown')
  await expect(watch.getByRole('heading')).toHaveText('Kites')
  await button(page, 'Watch from 0:00').press('Enter')
  await expect(panel(page)).toHaveCount(0)
  await expect.poll(async () => (await state())[0]).toBe(false)
})

test('says so when a video has no subtitles', async () => {
  await pasteLink(page, linkOf('silent_0001'))
  await expect(panel(page).getByRole('button', { name: /^Download/ })).toBeVisible()
  await expect(button(page, 'Read the text')).toHaveCount(0)
  await closePanel(page)
  await download(page, 'silent_0001')
  await expect(await savedTiles(page)).toHaveCount(1)
  await useMenu(page, 'Quiet hills', 'Read the text')
  await expect(panel(page).getByRole('alert')).toHaveText(
    'This video has no subtitles, so there is no text to read.',
  )
  await expect(button(page, 'Try again')).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(panel(page)).toHaveCount(0)
})
