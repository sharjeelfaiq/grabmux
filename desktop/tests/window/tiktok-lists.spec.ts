import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { fakeEngine } from './fake-engine'
import { launchApp, newProfile } from './launch'
import { pasteLink } from './paste'
import { button, panel, savedTiles, saveTo, unfold } from './screen'

// The real window and backend. Only yt-dlp is replaced, so TikTok is never contacted.
const PROFILE = 'https://www.tiktok.com/@kites'
const ids = [1, 2, 3].map((place) => `730000000000000000${place}`)
const refusal = (error: string) => ({ readError: `ERROR: [tiktok:user] x: ${error}` })

let engine: string
let programs: string
let app: ElectronApplication
let page: Page
test.beforeAll(() => {
  engine = join(newProfile(), 'engine')
  const videos = ids.map((id, index) => [id, { sample: 'tiktok.json', title: `Kite ${index + 1}` }])
  programs = fakeEngine(engine, {
    '@kites': { title: 'kites', listOf: 3, firstIds: ids },
    '@shy': refusal("This user's account is private. Log into an account that has access"),
    '@hidden': refusal('Unable to extract secondary user ID.'),
    '@kites/collection/Red-7300000000000000009': { title: 'kites-Red', listOf: 0 },
    ...(Object.fromEntries(videos) as object),
  })
})
test.beforeEach(async () => {
  app = await launchApp(newProfile(), [], programs)
  page = await app.firstWindow()
})
test.afterEach(() => app.close())

const rows = () => page.getByRole('list', { name: 'Videos of the list' }).getByRole('listitem')

test('saves the chosen videos of a profile, and marks them', async () => {
  const folder = newProfile()
  await saveTo(app, page, folder)
  await pasteLink(page, `${PROFILE}?lang=en`)
  await expect(panel(page).getByRole('heading', { name: 'kites' })).toBeVisible()
  await expect(panel(page)).toContainText('a folder with the name of the profile')
  await expect(rows()).toHaveCount(3)
  await rows().nth(1).getByRole('checkbox').click()
  await button(page, 'Download 2 videos').click()
  await expect(await savedTiles(page)).toHaveCount(2)
  expect(readdirSync(join(folder, 'kites'))).toHaveLength(2)

  await pasteLink(page, PROFILE)
  await expect(rows().filter({ hasText: 'Saved' })).toHaveCount(2)
  await expect(button(page, 'Download 1 video')).toBeEnabled()
  await button(page, 'Follow this profile').click()
  await button(page, 'Follow').click()
  await button(page, 'Close').click()
  await unfold(page, 'Following')
  await button(page, 'Look for new videos: kites').click()
  await expect(page.getByRole('region', { name: 'Following' })).toContainText('Nothing new')
})

test('explains lists that TikTok does not show, and those that Grabmux cannot read', async () => {
  for (const [link, words] of [
    ['https://www.tiktok.com/@shy', 'Grabmux saves only public videos.'],
    ['https://www.tiktok.com/@hidden', 'only after a sign-in, or it is empty'],
    [`${PROFILE}/collection/Red-7300000000000000009`, 'only after a sign-in, or it is empty'],
  ] as const) {
    await pasteLink(page, link)
    await expect(panel(page)).toContainText(words)
    await button(page, 'Close').click()
  }
  const before = readFileSync(join(engine, 'calls.txt'), 'utf8')
  for (const link of [
    'https://www.tiktok.com/tag/kites',
    'https://www.tiktok.com/music/Kites-7300000000000000001',
    'https://www.instagram.com/kites/',
    'https://www.facebook.com/kites',
  ]) {
    await pasteLink(page, link)
    await expect(page.getByText('at the moment. Single videos work')).toBeVisible()
  }
  expect(readFileSync(join(engine, 'calls.txt'), 'utf8')).toBe(before)
})
