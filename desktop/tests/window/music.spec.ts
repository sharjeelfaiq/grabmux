import { readdirSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { fakeEngine } from './fake-engine'
import { launchApp, newProfile } from './launch'
import { pasteLink } from './paste'
import {
  button,
  downloadButton,
  lastDownload,
  leaveOptions,
  openQuality,
  option,
  panel,
  savedTiles,
  saveTo,
} from './screen'

// The real window and backend. Only yt-dlp is replaced, so none of the sites is contacted.
const onSoundCloud = (name: string) => ({
  title: name,
  url: `https://soundcloud.com/kite-club/${name}`,
})
let app: ElectronApplication
let page: Page
let folder: string
test.beforeEach(async () => {
  const programs = fakeEngine(join(newProfile(), 'engine'), {
    'red-kites': { sample: 'soundcloud.json', title: 'Red kites' },
    'blue-kites': { sample: 'soundcloud.json#preview' },
    'kite-club/sets/hills': {
      title: 'Hills',
      listOf: 3,
      marks: [
        onSoundCloud('red-kites'),
        { ...onSoundCloud('blue-kites'), availability: 'premium_only' },
        onSoundCloud('green-kites'),
      ],
    },
    'green-kites': { sample: 'soundcloud.json', title: 'Green kites' },
    kItE12345: { sample: 'soundcloud.json#set' },
    bought: {
      readError:
        'ERROR: [Bandcamp] 900000001: No video formats found!; please report this issue on',
    },
  })
  app = await launchApp(newProfile(), [], programs)
  page = await app.firstWindow()
  folder = newProfile()
  await saveTo(app, page, folder)
})
test.afterEach(() => app.close())

test('saves a track, with choices for sound only', async () => {
  await pasteLink(page, 'https://m.soundcloud.com/kite-club/red-kites?si=abc')
  await expect(panel(page)).toContainText('Kite Club on SoundCloud')
  await expect(panel(page).getByRole('radio')).toHaveCount(6)
  await expect(panel(page).getByRole('radio', { name: /^Original/ })).toBeChecked()
  await expect(panel(page)).not.toContainText('photos')
  await expect(panel(page)).not.toContainText('Subtitles')
  await downloadButton(page).click()
  await expect(lastDownload(page)).toContainText('Saved and checked')
  expect(readdirSync(folder)).toEqual(['Red kites [kite-club-red-kites].m4a'])
})

test('corrects the title and the artist of a track before it is saved', async () => {
  await pasteLink(page, 'https://soundcloud.com/kite-club/red-kites')
  const row = await option(page, 'Title and artist')
  await expect(row).toContainText('Kite Club, Red kites')
  await row.click()
  await panel(page).getByLabel('Title', { exact: true }).fill('Blue kites')
  await panel(page).getByLabel('Artist', { exact: true }).fill('Ana')
  await button(page, 'Done').click()
  await expect(row).toContainText('Ana, Blue kites')
  await leaveOptions(page)
  await downloadButton(page).click()
  await expect(lastDownload(page)).toContainText('Saved and checked')
  expect(readdirSync(folder)).toEqual(['Blue kites [kite-club-red-kites].m4a'])
})

test('opens the set of a short link and saves its tracks', async () => {
  await pasteLink(page, 'https://on.soundcloud.com/kItE12345')
  await expect(panel(page).getByRole('heading', { name: 'Hills', exact: true })).toBeVisible()
  await expect(panel(page)).toContainText('3 tracks')
  await expect(panel(page)).toContainText('Keep this list to get its new tracks later')
  const rows = page.getByRole('list', { name: 'Videos of the list' }).getByRole('listitem')
  await expect(rows.nth(1)).toContainText('Only a short part can be heard')
  await openQuality(page)
  const names = await panel(page)
    .getByRole('combobox', { name: 'Quality' })
    .locator('option')
    .allTextContents()
  expect(names).toEqual([
    'Audio only',
    'Audio only (M4A)',
    'Audio only (MP3, high)',
    'Audio only (MP3, normal)',
    'Audio only (MP3, small)',
    'Audio only (Opus)',
    'Audio only (AAC)',
    'Audio only (FLAC)',
    'Audio only (WAV)',
  ])
  await button(page, 'Download 2 tracks').click()
  await expect(await savedTiles(page)).toHaveCount(2)
  expect(readdirSync(join(folder, 'Hills'))).toHaveLength(2)
})

test('explains tracks that cannot be heard in full', async () => {
  await pasteLink(page, 'https://soundcloud.com/kite-club/blue-kites')
  await expect(panel(page)).toContainText('SoundCloud plays only a short part of this track')
  await button(page, 'Close').click()
  await pasteLink(page, 'https://kiteclub.bandcamp.com/track/bought')
  await expect(panel(page)).toContainText('This track has to be paid for')
  await button(page, 'Close').click()
  await pasteLink(page, 'https://soundcloud.com/kite-club/red-kites/s-aB3dE')
  await expect(page.getByRole('alert')).toContainText('the private link of a track on SoundCloud')
})
