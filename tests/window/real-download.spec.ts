import { execFileSync } from 'node:child_process'
import { mkdirSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { ffprobe, serveLocalVideo, type LocalVideo } from '../engine/local-video'
import { launchApp, newProfile } from './launch'
import { linkField } from './paste'

// Slow PCs need a while to start yt-dlp for the first time.
const STARTUP = 40_000
test.setTimeout(120_000)

// The real window, backend and programs, with a small video from this PC.
let local: LocalVideo
let root: string
test.beforeAll(async () => {
  root = newProfile()
  local = await serveLocalVideo(join(root, 'server'))
})
test.afterAll(() => {
  local.server.closeAllConnections()
  local.server.close()
})

async function save(name: string, choose: (page: Page) => Promise<void>) {
  const folder = join(root, name)
  mkdirSync(folder)
  const programs = JSON.stringify(local.programs)
  const app = await launchApp(newProfile(), [], programs)
  try {
    const page = await app.firstWindow()
    await app.evaluate(({ dialog }, folder) => {
      dialog.showOpenDialog = () => Promise.resolve({ canceled: false, filePaths: [folder] })
    }, folder)
    await page.getByRole('button', { name: 'Change folder' }).click()
    const inUse = await app.evaluate(() => process.env['GRABMUX_TEST_PROGRAMS'])
    expect(inUse).toBe(programs)
    await linkField(page).fill('https://youtu.be/localvid_01')
    await choose(page)
    await page.getByRole('contentinfo').getByRole('button', { name: 'Download' }).click()
    await expect(page.getByRole('status')).toContainText('Saved and checked', { timeout: 40_000 })
  } finally {
    await app.close()
  }
  const files = readdirSync(folder)
  expect(files).toHaveLength(1)
  const args = ['-v', 'error', '-show_entries', 'stream=codec_name', '-of', 'csv=p=0']
  const codecs = execFileSync(ffprobe, [...args, join(folder, files[0]!)]).toString()
  return { file: files[0], codecs: codecs.trim().split(/\s+/) }
}

test('saves a video from the window to a finished file', async () => {
  const { file, codecs } = await save('video', async (page) => {
    await expect(page.getByRole('radio', { name: /Best quality/ })).toBeChecked({
      timeout: STARTUP,
    })
  })
  expect(file).toMatch(/\.mkv$/)
  expect(codecs.sort()).toEqual(['opus', 'vp9'])
})

test('saves only the sound, in its original codec', async () => {
  const { file, codecs } = await save('audio', (page) =>
    page.getByRole('radio', { name: /Audio only/ }).check(),
  )
  expect(file).toMatch(/\.webm$/)
  expect(codecs).toEqual(['opus'])
})
