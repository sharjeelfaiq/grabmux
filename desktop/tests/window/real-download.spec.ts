import { execFileSync } from 'node:child_process'
import { mkdirSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { ffprobe, serveLocalVideo, type LocalVideo } from '../engine/local-video'
import { launchApp, newProfile } from './launch'
import { linkField } from './paste'
import { downloadButton, lastDownload, panel, saveTo } from './screen'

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
    await saveTo(app, page, folder)
    const inUse = await app.evaluate(() => process.env['GRABMUX_TEST_PROGRAMS'])
    expect(inUse).toBe(programs)
    await linkField(page).fill('https://youtu.be/localvid_01')
    await choose(page)
    await downloadButton(page).click()
    await expect(lastDownload(page)).toContainText('Saved and checked', { timeout: 40_000 })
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
    await expect(panel(page).getByRole('radio', { name: / Best,/ })).toBeChecked({
      timeout: STARTUP,
    })
  })
  expect(file).toMatch(/\.mp4$/)
  expect(codecs.sort()).toEqual(['opus', 'vp9'])
})

test('saves only the sound, in its original codec', async () => {
  const { file, codecs } = await save('audio', (page) =>
    panel(page).getByRole('radio', { name: 'Audio only' }).check({ timeout: STARTUP }),
  )
  expect(file).toMatch(/\.webm$/)
  expect(codecs).toEqual(['opus'])
})
