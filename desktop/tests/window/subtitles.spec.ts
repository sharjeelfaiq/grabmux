import { readdirSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { linkOf } from './fake-details'
import { fakeEngine } from './fake-engine'
import { launchApp, newProfile } from './launch'
import { pasteLines, pasteLink } from './paste'
import {
  button,
  downloadButton,
  goHome,
  lastDownload,
  leaveOptions,
  openOption,
  openQuality,
  openSettings,
  option,
  panel,
  queueButton,
  queueRows,
  savedTiles,
  saveTo,
  showOptions,
} from './screen'

// The real window, backend and FFmpeg. Only yt-dlp is replaced.
const LIST = 'PLkites_00000001'
let programs: string
let folder: string
let app: ElectronApplication
let page: Page
test.beforeAll(() => {
  programs = fakeEngine(join(newProfile(), 'engine'), {
    several_001: {
      subtitles: { en: 'Hello', de: 'Hallo', fr: null },
      automaticCaptions: { 'en-orig': 'hello' },
      translations: { hi: 'namaste', ta: null, tr: 'merhaba' },
    },
    nothing_001: {},
    [LIST]: { title: 'Kites', listOf: 2, firstIds: ['several_001', 'nothing_001'] },
  })
})
test.beforeEach(async () => {
  folder = newProfile()
  app = await launchApp(newProfile(), [], programs)
  page = await app.firstWindow()
  await saveTo(app, page, folder)
})
test.afterEach(() => app.close())

const wish = () => option(page, 'Subtitles')
const language = (name: string) => panel(page).getByRole('checkbox', { name, exact: true })
const place = (name: string) => panel(page).getByRole('radio', { name })
const use = () => leaveOptions(page)

test('lists the languages and saves the chosen ones beside the video', async () => {
  await pasteLink(page, linkOf('several_001'))
  await expect(await wish()).toContainText('None')
  await (await wish()).click()
  await expect(panel(page).getByRole('checkbox')).toHaveCount(4)
  await expect(panel(page)).toContainText('English (automatic)')
  await expect(panel(page)).toContainText('they can have mistakes')
  await expect(panel(page).getByRole('radio')).toHaveCount(0)
  await language('English').check()
  await language('English (automatic)').check()
  await expect(place('Files beside it')).toBeChecked()
  await expect(place('SRT')).toBeChecked()
  await use()
  await expect(await wish()).toContainText('English, English (automatic)')
  await use()
  await downloadButton(page).click()
  await expect(lastDownload(page)).toContainText(
    'Subtitles beside the video: English, English (automatic).',
  )
  const endings = readdirSync(folder).map((name) => name.split(']')[1])
  expect(endings.sort()).toEqual(['.en-auto.srt', '.en.srt', '.mp4'])
})

test('puts them inside the video, and says which one is missing', async () => {
  await pasteLink(page, linkOf('several_001'))
  await (await wish()).click()
  await language('German').check()
  await language('French').check()
  await place('Inside the video').check()
  await use()
  await downloadButton(page).click()
  await expect(lastDownload(page)).toContainText('Subtitles inside the video: German.')
  await expect(lastDownload(page)).toContainText('These subtitles could not be saved: French')
  await expect(lastDownload(page)).toContainText('The video is complete.')
  expect(readdirSync(folder)).toHaveLength(1)
})

test('says that a video has no subtitles', async () => {
  await pasteLink(page, linkOf('nothing_001'))
  await showOptions(page)
  await expect(panel(page)).toContainText('This video has none')
  await expect(await wish()).toHaveCount(0)
  await use()
  await downloadButton(page).click()
  await expect(lastDownload(page)).toContainText('Saved and checked')
  await expect(lastDownload(page)).not.toContainText('ubtitles')
})

test('saves them for a video in the queue', async () => {
  await pasteLink(page, linkOf('several_001'))
  await (await wish()).click()
  await language('French').check()
  await use()
  await queueButton(page).click()
  await expect(queueRows(page)).toContainText('Best quality (MP4) with subtitles, next')
  await button(page, 'Start all').click()
  // It stays in the list, because there is something to say about it.
  await expect(queueRows(page)).toContainText('Saved, Best quality (MP4) with subtitles')
  await expect(queueRows(page)).toContainText('These subtitles could not be saved: French')
})

test('finds a machine translation, and saves it as VTT', async () => {
  await pasteLink(page, linkOf('several_001'))
  await (await wish()).click()
  await expect(panel(page).getByRole('checkbox')).toHaveCount(4)
  await button(page, 'Show machine translations').click()
  await expect(panel(page).getByRole('checkbox')).toHaveCount(7)
  const search = panel(page).getByRole('textbox', { name: 'Find a language' })
  await search.fill('tam')
  await expect(panel(page).getByRole('checkbox')).toHaveCount(5)
  await language('Tamil (machine translation)').check()
  await search.fill('HIN')
  // What was chosen stays in sight.
  await expect(panel(page).getByRole('checkbox')).toHaveCount(6)
  await language('Hindi (machine translation)').check()
  await search.fill('klingon')
  await expect(panel(page).getByRole('checkbox')).toHaveCount(6)
  await place('VTT').check()
  await expect(panel(page)).toContainText('VTT is for web pages.')
  await use()
  await expect(await wish()).toContainText(
    'Hindi (machine translation), Tamil (machine translation)',
  )
  await use()
  await downloadButton(page).click()
  await expect(lastDownload(page)).toContainText('beside the video: Hindi (machine translation).')
  await expect(lastDownload(page)).toContainText('Tamil (machine translation) (asked too often')
  const endings = readdirSync(folder).map((name) => name.split(']')[1])
  expect(endings.sort()).toEqual(['.hi-translated.vtt', '.mp4'])
})

test('remembers up to three languages', async () => {
  await openSettings(page, 'Saving', 'Subtitles')
  const add = page.getByRole('combobox', { name: 'Add a subtitle language' })
  for (const name of ['German', 'Hindi', 'French']) await add.selectOption(name)
  await expect(add).toHaveCount(0)
  await button(page, 'Remove French').click()
  await page
    .getByRole('combobox', { name: 'Place of subtitles' })
    .selectOption('LRC beside the video')
  await goHome(page)

  await pasteLink(page, linkOf('several_001'))
  await expect(await wish()).toContainText('German, no Hindi')
  await use()
  await downloadButton(page).click()
  await expect(lastDownload(page)).toContainText('Subtitles beside the video: German.')
  expect(readdirSync(folder).some((name) => name.endsWith('.de.lrc'))).toBe(true)
  await button(page, 'Close').click()

  await pasteLines(page, linkOf('several_001'), linkOf('nothing_001'))
  await button(page, 'Add 2 videos to queue').click()
  await button(page, 'Start all').click()
  await expect(queueRows(page).first()).toContainText('saved: Hindi (this video has none).')
  await expect(queueRows(page).last()).toContainText('German (this video has none), Hindi (this')
})

test('saves only the subtitles as texts, and shows them in the list of saved videos', async () => {
  await pasteLink(page, linkOf('several_001'))
  await (await wish()).click()
  await language('English').check()
  await language('German').check()
  await place('Text').check()
  await expect(panel(page)).toContainText('without times and repeated lines')
  await use()
  await openOption(page, 'Extra files')
  await panel(page).getByRole('checkbox', { name: 'Only these files, without the video' }).check()
  await use()
  await expect(panel(page)).toContainText('Grabmux saves only the subtitles, without the video.')
  await expect(downloadButton(page)).toHaveText('Download 2 files')
  await downloadButton(page).click()
  await expect(lastDownload(page)).toContainText('Subtitles: English, German.')
  const files = readdirSync(folder)
  expect(files).toHaveLength(2)
  expect(files.every((file) => file.endsWith('.txt'))).toBe(true)
  const tile = await savedTiles(page)
  await tile.getByRole('button', { name: /^Show files/ }).click()
  await expect(tile.getByRole('button', { name: 'Open file: Subtitles: German' })).toBeVisible()
})

test('explains before the download that a video has no subtitles', async () => {
  await pasteLink(page, linkOf('nothing_001'))
  await openOption(page, 'Extra files')
  const rows = panel(page)
  await expect(rows.getByRole('checkbox', { name: 'Subtitles' })).toHaveCount(0)
  await rows.getByRole('checkbox', { name: 'Preview picture' }).check()
  await rows.getByRole('checkbox', { name: 'Only these files, without the video' }).check()
  await rows.getByRole('checkbox', { name: 'Preview picture' }).uncheck()
  await use()
  await expect(panel(page)).toContainText('This video has no subtitles.')
  await expect(downloadButton(page)).toBeDisabled()
})

test('saves only the subtitles of a list, and explains a video that has none', async () => {
  await pasteLink(page, `https://www.youtube.com/playlist?list=${LIST}`)
  await openQuality(page)
  await button(page, 'Extra files').click()
  await panel(page).getByRole('checkbox', { name: 'Subtitles' }).check()
  await panel(page).getByRole('checkbox', { name: 'Only these files, without the video' }).check()
  await panel(page).getByLabel('Language of the subtitles').selectOption('German')
  await panel(page).getByLabel('Type of the subtitles').selectOption('Text')
  await expect(panel(page)).toContainText('Grabmux saves only the subtitles, without the video.')
  await button(page, 'Download 2 videos').click()
  const inList = join(folder, 'Kites')
  await expect(page.getByText('1 saved, 1 not saved')).toBeVisible()
  await button(page, 'Show 1 video').click()
  await expect(page.getByText('YouTube has nothing of what you chose').first()).toBeVisible()
  await expect(page.getByText('Unfinished downloads')).toHaveCount(0)
  expect(readdirSync(inList)).toEqual(['Sample 4K film part 1 2 [several_001].de.txt'])
})
