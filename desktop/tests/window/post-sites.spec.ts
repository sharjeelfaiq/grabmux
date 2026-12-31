import { readdirSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { fakeEngine } from './fake-engine'
import { launchApp, newProfile } from './launch'
import { pasteLink } from './paste'
import { button, downloadButton, panel, savedTiles, saveTo } from './screen'

// The real window and backend. Only yt-dlp is replaced, so none of the sites is contacted.
let app: ElectronApplication
let page: Page
test.beforeEach(async () => {
  const programs = fakeEngine(join(newProfile(), 'engine'), {
    '900000001': { sample: 'pinterest.json' },
    '900000002': { readError: 'ERROR: No suitable extractor found for URL http://example.com/1' },
    '7000000000000000001': { sample: 'linkedin.json', title: 'How a kite is made' },
    '7000000000000000003': {
      readError: 'ERROR: [linkedin:post] 7000000000000000003: There is no video in this post',
    },
    DkItEone_01: { sample: 'threads.json', title: 'A red kite over the hill' },
    DkItEgone01: { readError: 'ERROR: [threads:post] DkItEgone01: This video is not available' },
    '3kitered00002': { sample: 'bluesky.json', title: 'A red kite over the hill' },
    '3kiteshy00001': {
      readError: 'ERROR: [Bluesky] 3kiteshy00001: This is shown only to people who are logged in',
    },
  })
  app = await launchApp(newProfile(), [], programs)
  page = await app.firstWindow()
})
test.afterEach(() => app.close())

test('saves videos of LinkedIn, Bluesky and Threads under names that Windows accepts', async () => {
  const folder = newProfile()
  await saveTo(app, page, folder)
  await pasteLink(
    page,
    'https://www.linkedin.com/posts/kiteclub_kites-activity-7000000000000000001-aB3d?utm_source=share',
  )
  await expect(panel(page)).toContainText('Kite Club on LinkedIn')
  await downloadButton(page).click()
  await expect(await savedTiles(page)).toHaveCount(1)
  await pasteLink(page, 'https://bsky.app/profile/kites.example/post/3kitered00002')
  await expect(panel(page)).toContainText('Kite Club on Bluesky')
  await downloadButton(page).click()
  await expect(await savedTiles(page)).toHaveCount(2)
  await pasteLink(page, 'https://www.threads.com/@kite.club/post/DkItEone_01?xmt=AQGz')
  await expect(panel(page)).toContainText('Kite Club on Threads')
  await downloadButton(page).click()
  await expect(await savedTiles(page)).toHaveCount(3)
  expect(readdirSync(folder).sort()).toEqual([
    'A red kite over the hill [DkItEone_01].mp4',
    'A red kite over the hill [kites.example-3kitered00002].mp4',
    'How a kite is made [activity-7000000000000000001].mp4',
  ])
})

test('explains what cannot be saved', async () => {
  const cases = [
    ['https://www.pinterest.com/pin/900000002/', 'There is no video of Pinterest in this post'],
    [
      'https://www.linkedin.com/feed/update/urn:li:activity:7000000000000000003',
      'There is no video in this post',
    ],
    ['https://www.threads.net/t/DkItEgone01', 'Threads says this video is not available'],
    ['https://bsky.app/profile/kites.example/post/3kiteshy00001', 'Bluesky asks for a sign-in'],
  ] as const
  for (const [link, title] of cases) {
    await pasteLink(page, link)
    await expect(panel(page)).toContainText(title)
    // There is none for these sites.
    await expect(panel(page).getByRole('button', { name: /sign-in/i })).toHaveCount(0)
    await button(page, 'Close').click()
  }
  await pasteLink(page, 'https://www.snapchat.com/@kiteclub')
  await expect(page.getByRole('alert')).toContainText('cannot save stories of Snapchat')
})
