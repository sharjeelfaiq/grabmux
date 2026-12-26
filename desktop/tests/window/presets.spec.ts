import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { fakeStart, linkOf, startedDownloads } from './fake-details'
import { fakeEngine } from './fake-engine'
import { launchApp, newProfile } from './launch'
import { pasteLines, pasteLink } from './paste'
import {
  button,
  changeAll,
  closePanel,
  downloadButton,
  leaveOptions,
  openOption,
  openPart,
  openQuality,
  openSettings,
  option,
  panel,
  queueButton,
  queueRows,
  saveTo,
  useMenu,
} from './screen'

// The real window and backend. Only yt-dlp is replaced, so YouTube is never contacted.
const LIST = 'PLshort_0000001'
let programs: string
let app: ElectronApplication
let page: Page
test.beforeAll(() => {
  programs = fakeEngine(join(newProfile(), 'engine'), {
    works_00001: { title: 'First video' },
    works_00002: { title: 'Second video' },
    [LIST]: { title: 'Kites', listOf: 3 },
  })
})
test.beforeEach(async () => {
  app = await launchApp(newProfile(), [], programs)
  page = await app.firstWindow()
  await saveTo(app, page, newProfile())
})
test.afterEach(() => app.close())

/** For several videos the presets are buttons, and for one video a list behind Options. */
const preset = (name: string) => button(page, name)
const choice = (name: string) => panel(page).getByRole('radio', { name, exact: true })
const started = async () => {
  const all = (await startedDownloads(app)) as { quality: object }[]
  return all.at(-1)?.quality
}

test('saves choices under a name, and uses, changes and deletes them', async () => {
  await fakeStart(app, { ok: false, problem: 'busy', message: 'Stopped by the test.' })
  await pasteLink(page, linkOf('works_00001'))
  await openOption(page, 'Preset')
  await expect(choice('None')).toBeChecked()
  await choice('Music').check()
  await expect(await option(page, 'Preset')).toContainText('Music')
  await leaveOptions(page)
  await downloadButton(page).click()
  await expect.poll(started).toEqual({ kind: 'audio', format: 'mp3', level: 'high' })

  await panel(page).getByRole('radio', { name: 'Small' }).check()
  await openOption(page, 'Preset')
  await expect(choice('Music')).not.toBeChecked()
  await button(page, 'Save as preset').click()
  const name = page.getByLabel('Name of the preset')
  await expect(name).toHaveValue('Music')
  await expect(panel(page)).toContainText('These choices replace those of Music.')
  await name.fill('Music for the car')
  await name.press('Enter')
  await expect(choice('Music for the car')).toBeChecked()
  await choice('None').check()
  await leaveOptions(page)
  await downloadButton(page).click()
  await expect.poll(started).toEqual({ kind: 'best', container: 'mp4' })
  await closePanel(page)

  await openSettings(page, 'Saving', 'Quality', 'Presets')
  const rows = page.getByRole('list', { name: 'Presets' }).getByRole('listitem')
  await expect(rows).toHaveCount(4)
  await expect(rows.last()).toContainText('Audio only (MP3, small), no subtitles')
  await button(page, 'Change: Music for the car').click()
  await name.fill('Car')
  await panel(page).getByRole('combobox', { name: 'Quality' }).selectOption('Audio only (M4A)')
  await button(page, 'Save preset').click()
  await expect(rows.last()).toContainText('Audio only (M4A)')
  const usual = page.getByRole('combobox', { name: 'Default quality' })
  await usual.selectOption('Preset: Car')
  await button(page, 'Change: Best video').click()
  await button(page, 'Delete preset').click()
  await expect(rows).toHaveCount(3)

  // It is still there after a restart, and it is the default.
  await page.reload()
  await pasteLink(page, linkOf('works_00001'))
  await openOption(page, 'Preset')
  await expect(choice('Car')).toBeChecked()
  await expect(choice('Best video')).toHaveCount(0)
  await leaveOptions(page)
  await closePanel(page)
  await openSettings(page, 'Saving', 'Quality', 'Presets')
  await button(page, 'Change: Car').click()
  await button(page, 'Delete preset').click()
  await expect(usual).toHaveValue('best')
  await button(page, 'Bring back the first ones').click()
  await expect(rows).toHaveCount(3)
})

test('works for several links, lists and the queue', async () => {
  await pasteLines(page, linkOf('works_00001'), linkOf('works_00002'))
  await preset('Small file').click()
  await expect(panel(page)).toContainText('Small file, 480p (MP4)')
  await button(page, 'Add 2 videos to queue').click()
  await expect(queueRows(page)).toContainText(['480p (MP4)', '480p (MP4)'])

  await useMenu(page, linkOf('works_00001'), 'Change quality')
  await preset('Music').click()
  await button(page, 'Save choice').click()
  await expect(queueRows(page)).toContainText(['Audio only (MP3, high)', '480p (MP4)'])

  // For all of them, also with the subtitles of the preset.
  await page.evaluate(async () => {
    const { grabmux } = window as unknown as {
      grabmux: { setSettings: (change: object) => Promise<unknown> }
    }
    const subtitles = { languages: ['de'], embed: false, format: 'srt' }
    const presets = [
      { id: 'own', name: 'Lessons', quality: { kind: 'compatible' }, subtitles },
      { id: 'music', name: 'Music', quality: { kind: 'audio' } },
    ]
    await grabmux.setSettings({ presets })
  })
  await page.reload()
  await openPart(page, 'Downloading')
  await changeAll(page)
  await preset('Lessons').click()
  await button(page, 'Save choice').click()
  const changed = 'Plays anywhere with subtitles'
  await expect(queueRows(page)).toContainText([changed, changed])

  await pasteLink(page, `https://www.youtube.com/playlist?list=${LIST}`)
  await openQuality(page)
  await preset('Music').click()
  await expect(panel(page).getByRole('combobox', { name: 'Quality' })).toHaveValue('audio')
  await queueButton(page).click()
  await expect(page.getByRole('listitem', { name: /kites$/i })).toContainText('Audio only')
})

test('says what is used for a video that lacks something', async () => {
  await page.evaluate(async () => {
    const { grabmux } = window as unknown as {
      grabmux: { setSettings: (change: object) => Promise<unknown> }
    }
    const quality = { kind: 'best', split: {}, sounds: ['fr'] }
    await grabmux.setSettings({ presets: [{ id: 'own', name: 'Lessons', quality }] })
  })
  await page.reload()
  await pasteLink(page, linkOf('works_00001'))
  await openOption(page, 'Preset')
  await choice('Lessons').check()
  await expect(panel(page)).toContainText('This video has no chapters, so it is saved as one file.')
  await expect(panel(page)).toContainText('This video has no French sound.')
})
