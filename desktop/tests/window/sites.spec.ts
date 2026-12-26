import { readdirSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { fakeDetails, fakeStart, sampleVideo } from './fake-details'
import { fakeEngine } from './fake-engine'
import { launchApp, newProfile } from './launch'
import { pasteLink } from './paste'
import { downloadButton, lastDownload, now, panel, savedTiles, saveTo } from './screen'

// Made-up links, and no site is contacted.
const TIKTOK = 'https://www.tiktok.com/@maker/video/7300000000000000001?_r=1&user_id=2'

test('saves a video of TikTok, and names it in the queue and the history', async () => {
  const profile = newProfile()
  const folder = newProfile()
  const programs = fakeEngine(join(profile, 'fake'), {
    '7300000000000000001': { sample: 'tiktok.json', title: 'Kite video' },
  })
  const app = await launchApp(profile, [], programs)
  try {
    const page = await app.firstWindow()
    await saveTo(app, page, folder)

    await pasteLink(page, TIKTOK)
    await expect(panel(page)).toContainText('on TikTok')
    await downloadButton(page).click()
    await expect(lastDownload(page)).toContainText('Saved and checked')
    expect(readdirSync(folder)).toEqual(['Kite video [7300000000000000001].mp4'])

    await expect(await savedTiles(page)).toContainText(['Kite video'])
  } finally {
    await app.close()
  }
})

test('lists the videos of a post, and saves the chosen ones together', async () => {
  const profile = newProfile()
  const folder = newProfile()
  const programs = fakeEngine(join(profile, 'fake'), {
    CKitePost02: { sample: 'instagram-post.json' },
  })
  const app = await launchApp(profile, [], programs)
  try {
    const page = await app.firstWindow()
    await saveTo(app, page, folder)

    await pasteLink(page, 'https://www.instagram.com/p/CKitePost02/?igsh=abc')
    const post = page.getByRole('list', { name: 'Videos in this post' })
    await expect(post.getByRole('checkbox')).toHaveCount(2)
    await expect(page.getByText('The post also has 1 photo.')).toBeVisible()
    const buttons = panel(page)
    await expect(buttons.getByRole('button', { name: 'Add 2 videos to queue' })).toBeEnabled()
    // Both buttons fit into the panel, also with their numbers.
    const edges = async (one: typeof buttons) => (await one.boundingBox())!
    const { x, width } = await edges(downloadButton(page))
    const around = await edges(buttons)
    expect(x + width).toBeLessThanOrEqual(around.x + around.width)
    for (const box of await post.getByRole('checkbox').all()) await box.uncheck()
    await expect(downloadButton(page)).toBeDisabled()
    for (const box of await post.getByRole('checkbox').all()) await box.check()
    await buttons.getByRole('button', { name: /^Download 2 videos/ }).click()
    await expect(await savedTiles(page)).toHaveCount(2)
    expect(readdirSync(folder).sort()).toEqual([
      'Video by kites [CKitePost02-2].mp4',
      'Video by kites [CKitePost02-3].mp4',
    ])
  } finally {
    await app.close()
  }
})

test('shows a picture that arrives after the download has started', async () => {
  const app = await launchApp()
  try {
    const page = await app.firstWindow()
    const video = { ...sampleVideo, id: 'tiktok:7300000000000000001', thumbnailUrl: null }
    await fakeDetails(app, { '7300000000000000001': { reply: { status: 'ok', video } } })
    await fakeStart(app, { ok: true, jobId: 'job', warnings: [] })
    // TikTok answers only when the test says so.
    await app.evaluate(({ ipcMain }, picture) => {
      const waiting = new Promise<void>((done) => Object.assign(globalThis, { sendPicture: done }))
      ipcMain.removeHandler('picture:get')
      ipcMain.handle('picture:get', () => waiting.then(() => picture))
    }, sampleVideo.thumbnailUrl)

    await pasteLink(page, TIKTOK)
    await downloadButton(page).click()
    await expect(now(page)).toContainText('No picture')
    await app.evaluate(() => (globalThis as unknown as { sendPicture: () => void }).sendPicture())
    await expect(now(page).getByRole('presentation').first()).toBeVisible()
    await expect(now(page)).not.toContainText('No picture')
  } finally {
    await app.close()
  }
})
