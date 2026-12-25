import { readdirSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { linkOf } from './fake-details'
import { fakeEngine } from './fake-engine'
import { launchApp, newProfile } from './launch'
import { pasteLink } from './paste'
import { button, downloadButton, lastDownload, panel, queueRows, saveTo } from './screen'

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
  await saveTo(app, page, folder)
})
test.afterEach(() => app.close())

const wish = () => panel(page).getByRole('button', { name: /^Subtitles/ })
const language = (name: string) => panel(page).getByRole('checkbox', { name, exact: true })
const place = (name: string) => panel(page).getByRole('radio', { name })
const use = () => button(page, 'Use these subtitles').click()

test('lists the languages and saves the chosen ones beside the video', async () => {
  await pasteLink(page, linkOf('several_001'))
  await expect(wish()).toContainText('None')
  await wish().click()
  await expect(panel(page).getByRole('checkbox')).toHaveCount(4)
  await expect(panel(page)).toContainText('English (automatic)')
  await expect(panel(page)).toContainText('they can have mistakes')
  await expect(panel(page).getByRole('radio')).toHaveCount(0)
  await language('English').check()
  await language('English (automatic)').check()
  await expect(place('SRT files beside it')).toBeChecked()
  await use()
  await expect(wish()).toContainText('English, English (automatic)')
  await downloadButton(page).click()
  await expect(lastDownload(page)).toContainText(
    'Subtitles beside the video: English, English (automatic).',
  )
  const endings = readdirSync(folder).map((name) => name.split(']')[1])
  expect(endings.sort()).toEqual(['.en-auto.srt', '.en.srt', '.mp4'])
})

test('puts them inside the video, and says which one is missing', async () => {
  await pasteLink(page, linkOf('several_001'))
  await wish().click()
  await language('German').check()
  await language('French').check()
  await place('Inside the video').check()
  await use()
  await downloadButton(page).click()
  await expect(lastDownload(page)).toContainText('Subtitles inside the video: German.')
  await expect(lastDownload(page)).toContainText('These subtitles could not be saved: French.')
  await expect(lastDownload(page)).toContainText('The video is complete.')
  expect(readdirSync(folder)).toHaveLength(1)
})

test('says that a video has no subtitles', async () => {
  await pasteLink(page, linkOf('nothing_001'))
  await expect(panel(page)).toContainText('This video has none')
  await expect(wish()).toHaveCount(0)
  await downloadButton(page).click()
  await expect(lastDownload(page)).toContainText('Saved and checked')
  await expect(lastDownload(page)).not.toContainText('ubtitles')
})

test('saves them for a video in the queue', async () => {
  await pasteLink(page, linkOf('several_001'))
  await wish().click()
  await language('French').check()
  await use()
  await button(page, 'Add to queue').click()
  await expect(queueRows(page)).toContainText('Best quality (MP4) with subtitles, next')
  await button(page, 'Start queue').click()
  // It stays in the list, because there is something to say about it.
  await expect(queueRows(page)).toContainText('saved and checked')
  await expect(queueRows(page)).toContainText('These subtitles could not be saved: French.')
})
