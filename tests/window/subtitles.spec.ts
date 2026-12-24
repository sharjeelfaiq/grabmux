import { readdirSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { linkOf } from './fake-details'
import { fakeEngine } from './fake-engine'
import { launchApp, newProfile } from './launch'
import { pasteLink } from './paste'

// The real window, backend and FFmpeg. Only yt-dlp is replaced.
let programs: string
let folder: string
let app: ElectronApplication
let page: Page
test.beforeAll(() => {
  programs = fakeEngine(join(newProfile(), 'engine'), {
    several_001: {
      subtitles: { en: 'Hello', de: 'Hallo', fr: null },
      automaticCaptions: { 'en-orig': 'hello' },
    },
    nothing_001: {},
  })
})
test.beforeEach(async () => {
  folder = newProfile()
  app = await launchApp(newProfile(), [], programs)
  page = await app.firstWindow()
  await app.evaluate(({ dialog }, folder) => {
    dialog.showOpenDialog = () => Promise.resolve({ canceled: false, filePaths: [folder] })
  }, folder)
  await page.getByRole('button', { name: 'Change folder' }).click()
})
test.afterEach(() => app.close())

const group = () => page.getByRole('group', { name: 'Subtitles' })
const language = (name: string) => group().getByRole('checkbox', { name, exact: true })
const openList = () => group().getByRole('button', { name: 'Choose subtitles' }).click()
const download = () =>
  page.getByRole('contentinfo').getByRole('button', { name: 'Download' }).click()
const saved = () => page.getByRole('status')

test('lists the languages and saves the chosen ones beside the video', async () => {
  await pasteLink(page, linkOf('several_001'))
  await expect(group()).toContainText('None')
  await expect(group().getByRole('checkbox')).toHaveCount(0)
  await openList()
  await expect(group().getByRole('checkbox')).toHaveCount(4)
  await expect(group()).toContainText('English (automatic)')
  await expect(group().getByRole('radio')).toHaveCount(0)
  await language('English').check()
  await language('English (automatic)').check()
  await expect(group().getByRole('radio', { name: /beside the video/ })).toBeChecked()
  await group().getByRole('button', { name: 'Close the list' }).click()
  await expect(group().getByRole('checkbox')).toHaveCount(0)
  await expect(group()).toContainText('English, English (automatic)')
  await download()
  await expect(saved()).toContainText('Subtitles beside the video: English, English (automatic).')
  const endings = readdirSync(folder).map((name) => name.split(']')[1])
  expect(endings.sort()).toEqual(['.en-auto.srt', '.en.srt', '.mp4'])
})

test('puts them inside the video, and says which one is missing', async () => {
  await pasteLink(page, linkOf('several_001'))
  await openList()
  await language('German').check()
  await language('French').check()
  await group().getByRole('radio', { name: 'Inside the video file' }).check()
  await download()
  await expect(saved()).toContainText('Subtitles inside the video: German.')
  await expect(saved()).toContainText('These subtitles could not be saved: French.')
  await expect(saved()).toContainText('The video is complete.')
  expect(readdirSync(folder)).toHaveLength(1)
})

test('says that a video has no subtitles', async () => {
  await pasteLink(page, linkOf('nothing_001'))
  await expect(page.getByText('This video has no subtitles.')).toBeVisible()
  await expect(group().getByRole('button')).toHaveCount(0)
  await download()
  await expect(saved()).toContainText('Saved and checked')
  await expect(saved()).not.toContainText('ubtitles')
})

test('saves them for a video in the queue', async () => {
  await pasteLink(page, linkOf('several_001'))
  await openList()
  await language('French').check()
  await page.getByRole('button', { name: 'Add to queue' }).click()
  await page.getByRole('button', { name: 'Show queue' }).click()
  const row = page.getByRole('list', { name: 'Videos in the queue' }).getByRole('listitem')
  await expect(row).toContainText('Best quality (MP4) with subtitles, waiting')
  await page.getByRole('button', { name: 'Start queue' }).click()
  await expect(row).toContainText('saved and checked')
  await expect(row).toContainText('These subtitles could not be saved: French.')
})
