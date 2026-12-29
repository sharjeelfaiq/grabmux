import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { fakeEngine, sampleText } from './fake-engine'
import { launchApp, newProfile } from './launch'
import { linkField } from './paste'
import { menuLine, button, downloadButton, panel, savedTiles, saveTo } from './screen'

// The real window and backend. Only yt-dlp is replaced, so YouTube is never contacted.
const kite = (place: number) => ({
  id: `kite_${String(place).padStart(6, '0')}`,
  title: `Kite ${place}`,
  channel: 'Sample channel',
  duration: 60 + place,
})
const LIST = 'PLkites_0000001'
const results = [
  { ...kite(1), live_status: 'is_live' },
  {
    id: LIST,
    title: 'Kites by the sea',
    ie_key: 'YoutubeTab',
    url: `https://www.youtube.com/playlist?list=${LIST}`,
    channel: 'Sample channel',
  },
  {
    id: 'UCLA_DiR1FfKNvjuUpBHmylQ',
    title: 'Sample channel',
    ie_key: 'YoutubeTab',
    url: 'https://www.youtube.com/channel/UCLA_DiR1FfKNvjuUpBHmylQ',
    channel: 'Sample channel',
  },
  ...Array.from({ length: 20 }, (_, index) => kite(index + 4)),
]

let engine: string
let programs: string
let app: ElectronApplication
let page: Page
test.beforeAll(() => {
  engine = join(newProfile(), 'engine')
  programs = fakeEngine(engine, {
    'red kites': { results },
    [LIST]: { title: 'Kites by the sea', listOf: 3 },
    blocked: { readError: sampleText('bot-check.txt') },
  })
})
test.beforeEach(async () => {
  app = await launchApp(newProfile(), [], programs)
  page = await app.firstWindow()
})
test.afterEach(() => app.close())

const found = () => page.getByRole('list', { name: 'Results' }).getByRole('listitem')
const calls = () => readFileSync(join(engine, 'calls.txt'), 'utf8')
const search = async (words: string) => {
  await linkField(page).fill(words)
  await menuLine(page, 'Search YouTube').click()
}

test('searches only on a press, and loads more', async () => {
  await linkField(page).pressSequentially('red kites')
  await expect(page.getByText('Your words go to YouTube only when')).toBeVisible()
  await linkField(page).blur()
  await expect(page.getByRole('alert')).toHaveCount(0)
  await linkField(page).press('Enter')
  await expect(found()).toHaveCount(20)
  expect(calls()).toContain('search red kites 1:20\n')
  await expect(found().nth(0)).toContainText('Live now, Sample channel')
  await expect(found().nth(0).getByRole('checkbox')).toHaveCount(0)
  await expect(found().nth(1)).toContainText('Playlist, Sample channel')
  await expect(found().nth(2)).toContainText('Channel')
  await expect(found().nth(3)).toContainText('Kite 4Sample channel, 1:04')

  await button(page, 'Show more results').click()
  await expect(found()).toHaveCount(23)
  await button(page, 'Show more results').click()
  await expect(panel(page)).toContainText('YouTube has no more results.')
  await button(page, 'Close').click()
  // Nothing of the search stays.
  await expect(linkField(page)).toHaveValue('')
  await expect(button(page, 'Paste')).toBeVisible()
})

test('opens a result like a pasted link, goes back, and adds those with a tick', async () => {
  await saveTo(app, page, newProfile())
  await search('red kites')
  await found().nth(4).getByRole('checkbox').click()
  await found().nth(3).getByRole('button').click()
  await expect(downloadButton(page)).toBeEnabled()
  await expect(linkField(page)).toHaveValue(/watch\?v=kite_000004/)
  await button(page, 'Back to the results').click()
  await found().nth(1).getByRole('button').click()
  await expect(panel(page).getByRole('heading', { name: 'Kites by the sea' })).toBeVisible()
  await button(page, 'Back to the results').click()
  await expect(found()).toHaveCount(20)
  await found().nth(5).getByRole('checkbox').click()
  const before = calls().split('search ').length
  await button(page, 'Add 2 videos to queue').click()
  await expect(panel(page)).toHaveCount(0)
  await button(page, 'Start all').click()
  await expect(await savedTiles(page)).toHaveCount(2)
  await search('red kites')
  await expect(found().nth(4)).toContainText('Saved before')
  expect(calls().split('search ')).toHaveLength(before + 1)
})

test('explains a search that finds nothing, and one that YouTube blocks', async () => {
  await search('nothing at all')
  await expect(panel(page)).toContainText('YouTube found nothing for these words.')
  await button(page, 'Close').click()
  await search('blocked')
  await expect(panel(page).getByRole('heading', { name: /has paused this/ })).toBeVisible()
  await button(page, 'Close').click()
  // The next request is made only when the user wants it anyway.
  const before = calls()
  await search('red kites')
  await expect(button(page, 'Try again')).toBeVisible()
  expect(calls()).toBe(before)
  await button(page, 'Try again').click()
  await expect(found()).toHaveCount(20)
})
