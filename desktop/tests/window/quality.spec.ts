import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import type { GrabmuxApi } from '../../../shared/src/api'
import type { QualityChoice } from '../../../shared/src/quality'
import { fakeDetails, fakeStart, linkOf, sampleVideo, startedDownloads } from './fake-details'
import { launchApp } from './launch'
import { pasteLink } from './paste'

let app: ElectronApplication
let page: Page
test.beforeEach(async () => {
  app = await launchApp()
  page = await app.firstWindow()
  await fakeDetails(app, { sample_0001: { reply: { status: 'ok', video: sampleVideo } } })
  await fakeStart(app, { ok: true, jobId: 'job', warnings: [] })
})
test.afterEach(() => app.close())

const downloadButton = () =>
  page.getByRole('contentinfo').getByRole('button', { name: 'Download', exact: true })

const format = (name: 'MP4' | 'MKV' | 'MP3') =>
  page.getByRole('group', { name: 'Format' }).getByRole('radio', { name })

async function expectSent(quality: QualityChoice) {
  await downloadButton().click()
  await expect.poll(() => startedDownloads(app)).toEqual([{ videoId: sampleVideo.id, quality }])
  await expect(page.getByRole('progressbar')).toBeVisible()
}

/** Remembers a quality the way Settings does, and opens the window again. */
async function rememberQuality(defaultQuality: QualityChoice) {
  await page.evaluate(async (defaultQuality) => {
    const { grabmux } = window as unknown as { grabmux: GrabmuxApi }
    await grabmux.setSettings({ defaultQuality })
  }, defaultQuality)
  await page.reload()
}

test('downloads the best quality with one click', async () => {
  // There is nothing to download yet.
  await expect(downloadButton()).toHaveCount(0)
  await pasteLink(page, linkOf('sample_0001'))
  await expect(page.getByRole('radio', { name: 'Best quality 2160p' })).toBeChecked()
  await expect(format('MP4')).toBeChecked()
  await expect(page.getByRole('group', { name: 'Quality' })).toContainText('about 640 MB')
  await expectSent({ kind: 'best', container: 'mp4' })
})

test('shows every choice at the usual window size', async () => {
  await page.getByRole('button', { name: 'I understand' }).click()
  // The room inside the window that opens on a normal screen.
  await page.setViewportSize({ width: 944, height: 681 })
  const video = { ...sampleVideo, subtitles: [{ id: 'en', name: 'English', isAutomatic: false }] }
  await fakeDetails(app, { sample_0001: { reply: { status: 'ok', video } } })
  await pasteLink(page, linkOf('sample_0001'))
  for (const name of ['Quality', 'Format', 'Subtitles']) {
    await expect(page.getByRole('group', { name })).toBeInViewport({ ratio: 1 })
  }
})

test('lists the real resolutions with their sizes and sends the chosen one', async () => {
  await pasteLink(page, linkOf('sample_0001'))
  const list = page.getByLabel('Resolution', { exact: true })
  await expect(list.locator('option')).toHaveText([
    '2160p (about 640 MB)',
    '1080p (about 190 MB)',
    '360p (size unknown)',
  ])
  await list.selectOption('360')
  await expect(page.getByRole('radio', { name: 'Choose a resolution' })).toBeChecked()
  await expectSent({ kind: 'resolution', resolution: 360, container: 'mp4' })
})

test('sends the usual resolution when only the row is chosen', async () => {
  await pasteLink(page, linkOf('sample_0001'))
  await page.getByRole('radio', { name: 'Choose a resolution' }).check()
  await expectSent({ kind: 'resolution', resolution: 1080, container: 'mp4' })
})

test('sends MKV when it is chosen', async () => {
  await pasteLink(page, linkOf('sample_0001'))
  await format('MKV').check()
  await page.getByRole('radio', { name: 'Choose a resolution' }).check()
  await expect(format('MKV')).toBeChecked()
  await page.getByRole('radio', { name: /Best quality/ }).check()
  await expectSent({ kind: 'best', container: 'mkv' })
})

test('sends Plays anywhere', async () => {
  await pasteLink(page, linkOf('sample_0001'))
  await page.getByRole('radio', { name: 'Plays anywhere 1080p' }).check()
  await expect(format('MP4')).toHaveCount(0)
  await expect(page.getByText('Plays anywhere is always saved as MP4.')).toBeVisible()
  await expectSent({ kind: 'compatible' })
})

test('sends Audio only, and leaves it out when there is no separate sound', async () => {
  await rememberQuality({ kind: 'audio' })
  await fakeDetails(app, {
    sample_0001: { reply: { status: 'ok', video: sampleVideo } },
    sample_0002: { reply: { status: 'ok', video: { ...sampleVideo, audio: null } } },
  })
  await pasteLink(page, linkOf('sample_0002'))
  await expect(page.getByRole('radio', { name: /Best quality/ })).toBeChecked()
  await expect(page.getByRole('radio', { name: /Audio only/ })).toHaveCount(0)

  await pasteLink(page, linkOf('sample_0001'))
  await expect(page.getByRole('radio', { name: /Audio only/ })).toBeChecked()
  await expect(page.getByRole('group', { name: 'Quality' })).toContainText('about 10 MB')
  await expectSent({ kind: 'audio' })
  const panel = page.getByRole('region', { name: 'Download progress' })
  await expect(panel.getByRole('listitem')).toHaveText(['Audio', 'Checking'])
})

test('offers M4A for Audio only, with its own size', async () => {
  await pasteLink(page, linkOf('sample_0001'))
  await page.getByRole('radio', { name: /Audio only/ }).check()
  const formats = page.getByRole('group', { name: 'Format' })
  await expect(formats.getByRole('radio', { name: 'Original' })).toBeChecked()
  await formats.getByRole('radio', { name: 'M4A' }).check()
  await expect(page.getByRole('group', { name: 'Quality' })).toContainText('about 12 MB')
  await expectSent({ kind: 'audio', format: 'm4a' })
})

test('offers MP3 in three qualities, and says that it is converted', async () => {
  await pasteLink(page, linkOf('sample_0001'))
  await page.getByRole('radio', { name: /Audio only/ }).check()
  await format('MP3').check()
  const formats = page.getByRole('group', { name: 'Format' })
  await expect(formats).toContainText('MP3 is converted, which loses a little.')
  await expect(page.getByRole('radio', { name: 'High' })).toBeChecked()
  await page.getByRole('radio', { name: 'Small' }).check()
  await expectSent({ kind: 'audio', format: 'mp3', level: 'small' })
  const panel = page.getByRole('region', { name: 'Download progress' })
  await expect(panel.getByRole('listitem')).toHaveText(['Audio', 'Checking', 'Converting'])
})

test('uses MP3 from Settings', async () => {
  await page.getByRole('navigation').getByRole('button', { name: 'Settings' }).click()
  const setting = page.getByLabel('Default quality', { exact: true })
  await setting.selectOption('Audio only (MP3, normal)')
  await page.reload()
  await pasteLink(page, linkOf('sample_0001'))
  await expect(page.getByRole('radio', { name: 'Normal' })).toBeChecked()
  await expectSent({ kind: 'audio', format: 'mp3', level: 'normal' })
})

test('uses M4A from Settings, and says so when a video does not have it', async () => {
  await page.getByRole('navigation').getByRole('button', { name: 'Settings' }).click()
  const setting = page.getByLabel('Default quality', { exact: true })
  await setting.selectOption('Audio only (M4A)')
  await page.reload()
  await fakeDetails(app, {
    sample_0001: { reply: { status: 'ok', video: sampleVideo } },
    sample_0002: { reply: { status: 'ok', video: { ...sampleVideo, audioM4a: null } } },
  })
  const formats = page.getByRole('group', { name: 'Format' })
  await pasteLink(page, linkOf('sample_0001'))
  await expect(formats.getByRole('radio', { name: 'M4A' })).toBeChecked()

  await pasteLink(page, linkOf('sample_0002'))
  await expect(formats).toContainText(
    'This video has no M4A sound. Grabmux will save it in its original format.',
  )
  await expect(formats.getByRole('radio', { name: 'M4A' })).toHaveCount(0)
  await expect(formats.getByRole('radio', { name: 'Original' })).toBeChecked()
  await expectSent({ kind: 'audio' })
})

test('says which lower resolution replaces a missing one', async () => {
  await rememberQuality({ kind: 'resolution', resolution: 1440 })
  await pasteLink(page, linkOf('sample_0001'))
  await expect(page.getByRole('radio', { name: 'Choose a resolution' })).toBeChecked()
  const note = page.getByText('This video has no 1440p version. Grabmux will save it at 1080p.')
  await expect(note).toBeVisible()
  await expect(page.getByLabel('Resolution', { exact: true })).toHaveValue('1080')
  await page.getByRole('radio', { name: /Best quality/ }).check()
  await expect(note).toHaveCount(0)
})

test('shows why a download was refused', async () => {
  const message = 'The folder D:\\Gone was not found. Choose another folder.'
  await fakeStart(app, { ok: false, problem: 'folder-missing', message })
  await pasteLink(page, linkOf('sample_0001'))
  await downloadButton().click()
  await expect(page.getByRole('alert')).toHaveText(message)
  await expect(downloadButton()).toBeEnabled()
})
