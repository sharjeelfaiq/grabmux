import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import type { GrabmuxApi } from '../../../shared/src/api'
import type { QualityChoice } from '../../../shared/src/facts/video/quality'
import { fakeDetails, fakeStart, linkOf, sampleVideo, startedDownloads } from './fake-details'
import { launchApp } from './launch'
import { pasteLink } from './paste'
import {
  button,
  downloadButton,
  leaveOptions,
  now,
  openOption,
  openSettings,
  option,
  panel,
  queueButton,
} from './screen'

let app: ElectronApplication
let page: Page
test.beforeEach(async () => {
  app = await launchApp()
  page = await app.firstWindow()
  await fakeDetails(app, { sample_0001: { reply: { status: 'ok', video: sampleVideo } } })
  await fakeStart(app, { ok: true, jobId: 'job', warnings: [] })
})
test.afterEach(() => app.close())

const tiles = (label = 'Resolution') =>
  panel(page).getByRole('radiogroup', { name: label }).getByRole('radio')
const tile = (name: string | RegExp) => panel(page).getByRole('radio', { name })
const sound = (name: string) => tile(new RegExp(`^${name}`))
/** The quality that the button saves. */
const chosen = () =>
  panel(page)
    .getByRole('radiogroup', { name: /^(Resolution|Sound format)$/ })
    .getByRole('radio', { checked: true })
const chooseSound = () => tile('Audio only').check()

async function chooseMkv() {
  await openOption(page, 'File type')
  await tile('MKV').check()
  await expect(await option(page, 'File type')).toContainText('MKV')
  await leaveOptions(page)
}

async function expectSent(quality: QualityChoice) {
  await downloadButton(page).click()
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
  await expect(downloadButton(page)).toHaveCount(0)
  await pasteLink(page, linkOf('sample_0001'))
  await expect(tile('Best, 2160p, 640 MB')).toBeChecked()
  await expectSent({ kind: 'best', container: 'mp4' })
})

test('shows every quality and both buttons at the usual window size', async () => {
  await button(page, 'I understand').click()
  // The room inside the window that opens on a normal screen.
  await page.setViewportSize({ width: 1180, height: 800 })
  await pasteLink(page, linkOf('sample_0001'))
  await expect(tiles()).toHaveCount(4)
  for (const one of await tiles().all()) await expect(one).toBeInViewport({ ratio: 1 })
  await expect(queueButton(page)).toBeInViewport({ ratio: 1 })
  await expect(downloadButton(page)).toBeInViewport({ ratio: 1 })
})

test('lists the real resolutions with their sizes and sends the chosen one', async () => {
  await pasteLink(page, linkOf('sample_0001'))
  for (const name of [
    'Best, 2160p, 640 MB',
    '1080p, 190 MB',
    '360p, Size unknown',
    'Plays anywhere, 1080p MP4, 260 MB',
  ]) {
    await expect(panel(page).getByRole('radio', { name, exact: true })).toBeVisible()
  }
  await expect(tiles()).toHaveCount(4)
  await tile(/^360p/).check()
  await expect(downloadButton(page)).toHaveText('Download')
  await expectSent({ kind: 'resolution', resolution: 360, container: 'mp4' })
})

test('sends MKV when it is chosen, also after another quality', async () => {
  await pasteLink(page, linkOf('sample_0001'))
  await chooseMkv()
  await tile(/^1080p/).check()
  await tile(/^Best/).check()
  await expectSent({ kind: 'best', container: 'mkv' })
})

test('sends Plays anywhere', async () => {
  await pasteLink(page, linkOf('sample_0001'))
  await tile(/^Plays anywhere/).check()
  await expect(page.getByText('Plays anywhere is always saved as MP4.')).toBeVisible()
  // It has only one file type, so only the size is left to choose.
  await openOption(page, 'Largest file size')
  await expect(panel(page).getByRole('combobox', { name: 'Largest file size' })).toBeVisible()
  await expect(await option(page, 'File type')).not.toContainText('MKV')
  await leaveOptions(page)
  await expectSent({ kind: 'compatible' })
})

test('sends Audio only, and leaves it out when there is no separate sound', async () => {
  await rememberQuality({ kind: 'audio' })
  await fakeDetails(app, {
    sample_0001: { reply: { status: 'ok', video: sampleVideo } },
    sample_0002: { reply: { status: 'ok', video: { ...sampleVideo, audio: null } } },
  })
  await pasteLink(page, linkOf('sample_0002'))
  await expect(tile(/^Best/)).toBeChecked()
  await expect(tile('Audio only')).toHaveCount(0)

  await pasteLink(page, linkOf('sample_0001'))
  await expect(tile('Audio only')).toBeChecked()
  await expect(chosen()).toHaveAccessibleName(/10 MB$/)
  await expectSent({ kind: 'audio' })
  await report('audio')
  await expect(now(page)).toContainText('Downloading the sound')
})

const report = (step: 'audio' | 'converting') =>
  app.evaluate(({ BrowserWindow }, step) => {
    const progress = { step, percent: 50, bytesPerSecond: null, secondsLeft: null }
    const event = { type: 'progress', jobId: 'job', progress }
    BrowserWindow.getAllWindows()[0]!.webContents.send('download:event', event)
  }, step)

test('goes back to the picture after a look at the sound', async () => {
  await pasteLink(page, linkOf('sample_0001'))
  await chooseSound()
  await expect(tiles()).toHaveCount(0)
  await tile('Video').check()
  await expect(tile(/^Best/)).toBeChecked()
  await expectSent({ kind: 'best', container: 'mp4' })
})

test('offers M4A for Audio only, with its own size', async () => {
  await pasteLink(page, linkOf('sample_0001'))
  await chooseSound()
  await expect(sound('Original')).toBeChecked()
  await sound('M4A').check()
  await expect(chosen()).toHaveAccessibleName(/12 MB$/)
  await expectSent({ kind: 'audio', format: 'm4a' })
})

test('offers MP3 in three qualities, and says that it is converted', async () => {
  await pasteLink(page, linkOf('sample_0001'))
  await chooseSound()
  await sound('MP3').check()
  await expect(panel(page)).toContainText('MP3 is converted, which loses a little.')
  await expect(tile('High')).toBeChecked()
  await expect(tiles('MP3 quality')).toHaveCount(3)
  await tile('Small').check()
  await expectSent({ kind: 'audio', format: 'mp3', level: 'small' })
  await report('converting')
  await expect(now(page)).toContainText('Converting the sound')
})

test('offers more formats, and says which are converted and which are only larger', async () => {
  await fakeDetails(app, {
    sample_0001: {
      reply: {
        status: 'ok',
        video: { ...sampleVideo, ownSounds: { opus: { estimatedBytes: 7 * 1024 ** 2 } } },
      },
    },
  })
  await pasteLink(page, linkOf('sample_0001'))
  await chooseSound()
  await sound('Opus').check()
  await expect(panel(page)).toContainText('The site sends Opus, so nothing is converted.')
  await expect(chosen()).toHaveAccessibleName(/7.0 MB$/)
  for (const name of ['FLAC', 'WAV']) {
    await sound(name).check()
    await expect(panel(page)).toContainText(
      `${name} files are much larger than the original, but do not sound better.`,
    )
  }
  await expectSent({ kind: 'audio', format: 'wav' })
})

test('uses MP3 from Settings', async () => {
  await openSettings(page, 'Saving', 'Quality')
  await page
    .getByLabel('Default quality')
    .and(page.getByRole('combobox'))
    .selectOption('Audio only (MP3, normal)')
  await page.reload()
  await pasteLink(page, linkOf('sample_0001'))
  await expect(tile('Normal')).toBeChecked()
  await expectSent({ kind: 'audio', format: 'mp3', level: 'normal' })
})

test('uses M4A from Settings, and says so when a video does not have it', async () => {
  await openSettings(page, 'Saving', 'Quality')
  await page
    .getByLabel('Default quality')
    .and(page.getByRole('combobox'))
    .selectOption('Audio only (M4A)')
  await page.reload()
  await fakeDetails(app, {
    sample_0001: { reply: { status: 'ok', video: sampleVideo } },
    sample_0002: { reply: { status: 'ok', video: { ...sampleVideo, audioM4a: null } } },
  })
  await pasteLink(page, linkOf('sample_0001'))
  await expect(sound('M4A')).toBeChecked()

  await pasteLink(page, linkOf('sample_0002'))
  await expect(panel(page)).toContainText(
    'This video has no M4A sound. Grabmux will save it in its original format.',
  )
  await expect(sound('M4A')).toHaveCount(0)
  await expect(sound('Original')).toBeChecked()
  await expectSent({ kind: 'audio' })
})

test('says which lower resolution replaces a missing one', async () => {
  await rememberQuality({ kind: 'resolution', resolution: 1440 })
  await pasteLink(page, linkOf('sample_0001'))
  const note = page.getByText('This video has no 1440p version. Grabmux will save it at 1080p.')
  await expect(note).toBeVisible()
  await expect(tile(/^1080p/)).toBeChecked()
  await tile(/^Best/).check()
  await expect(note).toHaveCount(0)
})

test('shows why a download was refused', async () => {
  const message = 'The folder D:\\Gone was not found. Choose another folder.'
  await fakeStart(app, { ok: false, problem: 'folder-missing', message })
  await pasteLink(page, linkOf('sample_0001'))
  await downloadButton(page).click()
  await expect(page.getByRole('alert')).toHaveText(message)
  // Also in the smallest window, where the choices are longer than the panel.
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.setSize(560, 480))
  await expect(page.getByRole('alert')).toBeInViewport({ ratio: 1 })
  await expect(downloadButton(page)).toBeEnabled()
})
