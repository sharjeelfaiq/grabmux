import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { fakeEngine } from './fake-engine'
import { launchApp, newProfile } from './launch'
import { pasteLink } from './paste'
import { button, lastDownload, panel, savedTiles, saveTo } from './screen'

// The real window and backend. Only yt-dlp is replaced, so Twitch and Kick are never contacted.
let engine: string
let app: ElectronApplication
let page: Page
test.beforeAll(() => (engine = join(newProfile(), 'engine')))
test.beforeEach(async () => {
  const programs = fakeEngine(engine, {
    'kiteclub/videos': {
      title: 'kiteclub - All Videos sorted by Date',
      listOf: 3,
      firstIds: ['900000003', '900000002', '900000001'],
      marks: [{ is_live: true }, { availability: 'subscriber_only' }, { duration: 37_608 }],
    },
    'kiteclub/clips': { title: 'Kite Club - Clips sorted by Date (All Time)', listOf: 2 },
    'nobody/videos': { title: 'nobody - All Videos sorted by Date' },
    '900000001': { sample: 'twitch.json', title: 'Kites all afternoon' },
    '900000009': { readError: SUBSCRIBERS },
    // The page of a channel is that of its stream, while there is one.
    kiteclub: { readError: NOT_LIVE },
    nobody: { readError: NOT_LIVE },
    'red-kites': { sample: 'twitch.json#running' },
    'red-kites/videos': { title: 'red-kites - All Videos sorted by Date', listOf: 1 },
  })
  app = await launchApp(newProfile(), [], programs)
  page = await app.firstWindow()
})
test.afterEach(() => app.close())

const NOT_LIVE = 'ERROR: [twitch:stream] kiteclub: The channel is not currently live'
const SUBSCRIBERS =
  'ERROR: [twitch:vod] 900000009: You must be logged into an account that has access to this subscriber-only content. Use --cookies for the authentication'

test('saves a recording from the page of a channel, and marks what cannot be saved', async () => {
  const folder = newProfile()
  await saveTo(app, page, folder)
  await pasteLink(page, 'https://www.twitch.tv/KiteClub')
  await expect(panel(page).getByRole('heading', { name: 'kiteclub', exact: true })).toBeVisible()
  await expect(panel(page)).toContainText('3 videos. To record a stream while it runs')
  const rows = page.getByRole('list', { name: 'Videos of the list' }).getByRole('listitem')
  await expect(rows.nth(0)).toContainText('Live')
  await expect(rows.nth(1)).toContainText('For members of the channel')
  await expect(rows.nth(2)).toContainText('10:26:48')
  await expect(rows.getByRole('checkbox')).toHaveCount(1)
  await button(page, 'Download 1 video').click()
  await expect(await savedTiles(page)).toHaveCount(1)
  expect(readdirSync(folder)).toEqual(['kiteclub'])
  expect(readdirSync(join(folder, 'kiteclub'))).toHaveLength(1)

  await pasteLink(page, 'https://www.twitch.tv/videos/900000001?t=1h2m')
  await expect(panel(page)).toContainText('Kite Club on Twitch')
  // Calculated from how fast it plays, because Twitch names no size.
  await expect(panel(page).getByRole('radio', { name: /^Best/ })).toHaveAccessibleName(
    /, 2\.\d MB$/,
  )
})

test('lists the newest clips of a channel', async () => {
  await pasteLink(page, 'https://kick.com/kiteclub/clips?range=week')
  await expect(
    panel(page).getByRole('heading', { name: 'Kite Club - Clips', exact: true }),
  ).toBeVisible()
  await expect(panel(page)).not.toContainText('while it runs')
  const calls = readFileSync(join(engine, 'calls.txt'), 'utf8')
  expect(calls).toContain('list kiteclub/clips')
})

test('says why there is nothing to save', async () => {
  await pasteLink(page, 'https://www.twitch.tv/nobody')
  await expect(panel(page)).toContainText('This profile has no videos.')
  await expect(panel(page)).toContainText('To record a stream while it runs, paste the link')
  await button(page, 'Close').click()
  await pasteLink(page, 'https://www.twitch.tv/videos/900000009')
  await expect(panel(page)).toContainText('This video is for channel members')
  await button(page, 'Close').click()
  await pasteLink(page, 'https://player.twitch.tv/?channel=kiteclub&parent=example.org')
  await expect(panel(page)).toContainText('This channel is not live now')
  await expect(lastDownload(page)).toHaveCount(0)
})

test('opens the stream of a channel that is live, and its finished videos', async () => {
  await pasteLink(page, 'https://www.twitch.tv/red-kites')
  await expect(panel(page)).toContainText('Live now')
  await expect(button(page, 'Record from now')).toBeEnabled()
  await button(page, 'Show finished videos of this channel').click()
  await expect(panel(page)).toContainText('1 video. To record a stream while it runs')
})
