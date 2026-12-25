import { readdirSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { fakeEngine } from './fake-engine'
import { launchApp, newProfile } from './launch'
import { pasteLink } from './paste'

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
    await app.evaluate(({ dialog }, folder) => {
      dialog.showOpenDialog = () => Promise.resolve({ canceled: false, filePaths: [folder] })
    }, folder)
    await page.getByRole('button', { name: 'Change folder' }).click()
    await expect(page.getByRole('group', { name: 'Save folder' })).toContainText(folder)

    await pasteLink(page, TIKTOK)
    await expect(page.getByRole('radio', { name: /^Best quality/ })).toBeVisible()
    await page.getByRole('contentinfo').getByRole('button', { name: 'Download' }).click()
    await expect(page.getByRole('status')).toContainText('Saved and checked')
    expect(readdirSync(folder)).toEqual(['Kite video [7300000000000000001].mp4'])

    await page
      .getByRole('navigation')
      .getByRole('button', { name: /^History/ })
      .click()
    await expect(page.getByText('Kite video')).toBeVisible()
  } finally {
    await app.close()
  }
})

test('says which sites work when a link belongs to another one', async () => {
  const app = await launchApp()
  try {
    const page = await app.firstWindow()
    await pasteLink(page, 'https://example.com/video/1')
    await expect(page.getByRole('alert')).toContainText('YouTube, TikTok, Facebook or Instagram')
  } finally {
    await app.close()
  }
})
