import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { fakeStart, linkOf, startedDownloads } from './fake-details'
import { fakeEngine } from './fake-engine'
import { launchApp, newProfile } from './launch'
import { pasteLink } from './paste'
import { button, downloadButton, leaveOptions, option, panel, saveTo } from './screen'

// The real window and backend. The versions are those of a real 4K video.
let programs: string
let app: ElectronApplication
let page: Page
test.beforeAll(() => {
  programs = fakeEngine(join(newProfile(), 'engine'), { several_001: {} })
})
test.beforeEach(async () => {
  app = await launchApp(newProfile(), [], programs)
  page = await app.firstWindow()
  await saveTo(app, page, newProfile())
  await fakeStart(app, { ok: false, problem: 'busy', message: 'Stopped by the test.' })
  await pasteLink(page, linkOf('several_001'))
})
test.afterEach(() => app.close())

const wish = () => option(page, 'File type')
const type = () => panel(page).getByRole('combobox', { name: 'Type of the picture' })
const radio = (name: string | RegExp) => panel(page).getByRole('radio', { name })
const use = () => leaveOptions(page)
const started = async () => {
  const [first] = (await startedDownloads(app)) as { quality: object }[]
  return first?.quality
}

test('changes nothing until the user does', async () => {
  await expect(await wish()).toContainText('MP4')
  await (await wish()).click()
  await expect(type()).toHaveValue('')
  await use()
  await downloadButton(page).click()
  await expect.poll(started).toEqual({ kind: 'best', container: 'mp4' })
})

test('prefers a type of the picture, and shows only its resolutions', async () => {
  await expect(radio(/^Best, 2160p/)).toBeVisible()
  await (await wish()).click()
  await type().selectOption('H.264')
  await expect(panel(page)).toContainText('Saves 1080p, H.264, 60 fps')
  await panel(page).getByRole('checkbox', { name: 'At most 30 pictures a second' }).check()
  await expect(panel(page).getByRole('status').first()).toContainText('30 fps')
  await use()
  await expect(await wish()).toContainText('MP4, H.264, 30 fps')
  await use()
  await expect(panel(page)).toContainText('MP4, H.264, 30 fps')
  await expect(radio(/^Best, 2160p/)).toHaveCount(0)
  await downloadButton(page).click()
  await expect
    .poll(started)
    .toEqual({ kind: 'best', container: 'mp4', picture: { codec: 'h264', isSlow: true } })
})

test('offers WebM and MOV only for a picture that fits', async () => {
  await (await wish()).click()
  await expect(radio('MOV')).toHaveCount(0)
  await radio('WebM').check()
  await type().selectOption('H.264')
  await expect(radio('WebM')).toHaveCount(0)
  await expect(panel(page)).toContainText('WebM cannot hold this picture as it is.')
  await radio('MOV').check()
  await expect(panel(page)).not.toContainText('cannot hold')
})

test('saves one exact version, until another resolution is chosen', async () => {
  await (await wish()).click()
  await button(page, 'Show all versions').click()
  const versions = panel(page).getByRole('list', { name: 'All versions' })
  await versions
    .getByRole('radio', { name: /^1080p, AV1/ })
    .first()
    .check()
  await use()
  await expect(await wish()).toContainText('MP4, 1080p, AV1')
  await use()
  await expect(radio(/^1080p/)).toBeChecked()
  await downloadButton(page).click()
  await expect.poll(started).toMatchObject({ kind: 'resolution', resolution: 1080 })
  expect(await started()).toHaveProperty('picture.version')
  await radio(/^720p/).check()
  await expect(await wish()).toHaveText(/MP4$/)
})
