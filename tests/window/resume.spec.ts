import { readdirSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { serveLocalVideo, type LocalVideo } from '../engine/local-video'
import { launchApp, newProfile } from './launch'
import { pasteLink } from './paste'

// The real window, backend and programs, with a small video from this PC.
test.setTimeout(120_000)
let local: LocalVideo
test.beforeAll(async () => {
  local = await serveLocalVideo(join(newProfile(), 'server'))
})
test.afterAll(() => {
  local.server.closeAllConnections()
  local.server.close()
})

let profile: string
let folder: string
let app: ElectronApplication
let page: Page
async function open() {
  app = await launchApp(profile, [], JSON.stringify(local.programs))
  page = await app.firstWindow()
}
const partialFiles = () =>
  readdirSync(folder, { recursive: true }).filter((name) => String(name).endsWith('.part'))

/** Stops in the middle of the picture. */
async function startDownload() {
  profile = newProfile()
  folder = newProfile()
  await open()
  await app.evaluate(({ dialog }, folder) => {
    dialog.showOpenDialog = () => Promise.resolve({ canceled: false, filePaths: [folder] })
    dialog.showMessageBox = () => Promise.resolve({ response: 1, checkboxChecked: false })
  }, folder)
  await page.getByRole('button', { name: 'Change folder' }).click()
  await pasteLink(page, 'https://youtu.be/localvid_01')
  const download = page.getByRole('contentinfo').getByRole('button', { name: 'Download' })
  await expect(download).toBeEnabled({ timeout: 40_000 })
  Object.assign(local, { stalls: true, sends: 12_000 })
  await download.click()
  await expect.poll(partialFiles, { timeout: 40_000 }).toHaveLength(1)
}

const unfinished = () => page.getByRole('region', { name: 'Unfinished downloads' })

test('continues after a crash', async () => {
  await startDownload()
  // Playwright starts the app through another program, so its own process id is the wrong one.
  process.kill(await app.evaluate(() => process.pid), 'SIGKILL')
  local.stalls = false

  // Windows needs a moment to end the old copy. Until then a new one closes itself.
  await expect(open).toPass({ timeout: 20_000 })
  await expect(unfinished()).toContainText('Local: clip')
  await expect(unfinished()).toContainText('Best quality (MP4)')
  await unfinished().getByRole('button', { name: 'Continue: Local: clip' }).click()
  // The old yt-dlp still has the file, so Grabmux waits until its connection ends.
  await expect(page.getByRole('progressbar')).toBeVisible({ timeout: 40_000 })
  await page.waitForTimeout(1000)
  await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '0')
  local.server.closeAllConnections()
  await expect(page.getByRole('status')).toContainText('Saved and checked', { timeout: 60_000 })
  expect(readdirSync(folder)).toEqual(['Local clip [localvid_01].mp4'])
  await app.close()
})

test('offers a download again after the app was closed, and deletes its files', async () => {
  await startDownload()
  const closed = app.waitForEvent('close')
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.close())
  await closed
  local.stalls = false

  await open()
  await unfinished().getByRole('button', { name: 'Delete files: Local: clip' }).click()
  await expect(unfinished()).toHaveCount(0)
  expect(readdirSync(folder)).toEqual([])
  await app.close()
})
