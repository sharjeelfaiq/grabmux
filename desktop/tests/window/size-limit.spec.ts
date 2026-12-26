import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { fakeDetails, fakeStart, linkOf, sampleVideo, startedDownloads } from './fake-details'
import { fakeEngine } from './fake-engine'
import { launchApp, newProfile } from './launch'
import { pasteLines, pasteLink } from './paste'
import { button, downloadButton, panel, queueRows, saveTo } from './screen'

// The real window and backend. The sizes are those of a real 4K video.
const LIST = 'PLlimit_0000001'
let programs: string
let app: ElectronApplication
let page: Page
test.beforeAll(() => {
  programs = fakeEngine(join(newProfile(), 'engine'), {
    limits_0001: {},
    limits_0002: {},
    [LIST]: { title: 'Kites', listOf: 3 },
  })
})
test.beforeEach(async () => {
  app = await launchApp(newProfile(), [], programs)
  page = await app.firstWindow()
  await saveTo(app, page, newProfile())
})
test.afterEach(() => app.close())

const wish = () => panel(page).getByRole('button', { name: /^More choices/ })
const limit = () => panel(page).getByRole('combobox', { name: 'Largest size' })
const own = () => panel(page).getByRole('textbox', { name: 'Largest size in MB' })
const radio = (name: RegExp) => panel(page).getByRole('radio', { name })
const use = () => button(page, 'Use these choices').click()

test('saves the best version that fits, and shows it before the start', async () => {
  await fakeStart(app, { ok: false, problem: 'busy', message: 'Stopped by the test.' })
  await pasteLink(page, linkOf('limits_0001'))
  await wish().click()
  await limit().selectOption('Up to 100 MB')
  await expect(panel(page)).toContainText('Saves 720p, H.264, 30 fps')
  await use()
  await expect(wish()).toContainText('up to 100 MB')
  await expect(radio(/^2160p|^1080p/)).toHaveCount(0)
  await expect(radio(/^720p/)).toBeVisible()
  await expect(downloadButton(page)).toContainText('MB')
  await downloadButton(page).click()
  await expect
    .poll(async () => ((await startedDownloads(app)) as { quality: object }[])[0]?.quality)
    .toEqual({ kind: 'best', container: 'mp4', maxMb: 100 })
})

test('takes an own number, and offers the smallest version when none fits', async () => {
  await pasteLink(page, linkOf('limits_0001'))
  await wish().click()
  await limit().selectOption('Another size')
  await own().fill('ten')
  await expect(panel(page).getByRole('alert')).toContainText('Write a whole number')
  await own().fill('200')
  await expect(panel(page).getByRole('alert')).toHaveCount(0)
  await expect(panel(page)).toContainText('Saves 1080p')
  await own().fill('10')
  await use()
  await expect(panel(page)).toContainText('No version of this video fits into 10 MB.')
  await expect(radio(/^360p/)).toBeVisible()
  await expect(radio(/^720p/)).toHaveCount(0)
  await wish().click()
  await expect(own()).toHaveValue('10')
  await limit().selectOption('Any size')
  await use()
  await expect(radio(/^2160p/)).toBeVisible()
})

test('promises nothing when the site gives no sizes', async () => {
  const versions = [
    {
      ...{ id: '1', resolution: 360, codec: null, fps: null, isHdr: false },
      ...{ estimatedBytes: null, fits: [] },
    },
  ]
  const video = { ...sampleVideo, qualities: [sampleVideo.qualities[2]!], versions }
  await fakeDetails(app, { sample_0001: { reply: { status: 'ok', video } } })
  await pasteLink(page, linkOf('sample_0001'))
  await wish().click()
  await limit().selectOption('Up to 16 MB')
  await use()
  await expect(panel(page)).toContainText('cannot promise that it stays under 16 MB')
})

test('counts for each video of a list', async () => {
  await pasteLink(page, `https://www.youtube.com/playlist?list=${LIST}`)
  await limit().selectOption('Another size')
  await own().fill('10')
  // Three videos of about a minute would need more.
  await expect(panel(page)).toContainText(/29 MB/)
  await expect(panel(page)).toContainText('A video without one is saved in its smallest version.')
})

test('stays with the videos in the queue, and can be changed there', async () => {
  await pasteLines(page, linkOf('limits_0001'), linkOf('limits_0002'))
  await button(page, 'Add 2 videos to queue').click()
  await button(page, 'Change list').click()
  await button(page, 'Change all waiting videos').click()
  await limit().selectOption('Up to 25 MB')
  await button(page, 'Save choice').click()
  await button(page, 'Done changing').click()
  await expect(queueRows(page).first()).toContainText('up to 25 MB')
  await expect(queueRows(page).nth(1)).toContainText('up to 25 MB')
})
