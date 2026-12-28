import { copyFileSync } from 'node:fs'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { makeMedia, VIDEO_INPUT } from '../engine/local-video'
import { linkOf } from './fake-details'
import { fakeEngine } from './fake-engine'
import { launchApp, newProfile } from './launch'
import { pasteLink } from './paste'
import {
  button,
  download,
  goHome,
  lastDownload,
  openPart,
  openSettings,
  panel,
  saveTo,
} from './screen'

// The real window and backend. Only yt-dlp is replaced.
let profile: string
let app: ElectronApplication
let page: Page

const sample = join(newProfile(), 'sample.mp4')
test.beforeAll(() => void makeMedia(sample, [...VIDEO_INPUT, '-c:v', 'libopenh264']))

/** Starts Grabmux with so many saved videos, and with what it remembers for its hints. */
async function start(videos: number, guide: object = {}) {
  profile = newProfile()
  // The first start makes the database.
  app = await launchApp(profile)
  await expect((await app.firstWindow()).getByRole('main')).toBeVisible()
  await app.close()
  const database = new DatabaseSync(join(profile, 'grabmux.db'))
  const add = database.prepare(
    `INSERT INTO downloads (video_id, title, quality, file_path, finished_at, duration_seconds)
     VALUES (?, ?, '{"kind":"best"}', ?, ?, 60)`,
  )
  const file = join(profile, 'Kites.mp4')
  copyFileSync(sample, file)
  for (let i = 0; i < videos; i++) {
    const at = new Date(Date.UTC(2026, 0, 1, 0, i)).toISOString()
    add.run(`works_${10000 + i}`, `Kites ${i}`, file, at)
  }
  database
    .prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('guide', ?)")
    .run(JSON.stringify({ seen: '99.0.0', ...guide }))
  database.close()
  await open()
  // No hint comes beside this notice.
  if (videos > 0) await button(page, 'I understand').click()
}
async function open() {
  const programs = fakeEngine(join(profile, 'engine'), {
    private_001: { readError: 'ERROR: [youtube] private_001: Private video' },
  })
  app = await launchApp(profile, [], programs)
  page = await app.firstWindow()
  await expect(page.getByRole('main')).toBeVisible()
  // No browser and no player may open during the tests.
  await app.evaluate(({ shell }) => {
    const opened: string[] = []
    Object.assign(globalThis, { opened })
    shell.openPath = () => Promise.resolve('')
    shell.openExternal = (address) => {
      opened.push(address)
      return Promise.resolve()
    }
  })
}
test.afterEach(() => app.close())

const opened = () => app.evaluate(() => (globalThis as { opened?: string[] }).opened)
const heading = () => page.getByRole('heading', { level: 1 })
const hint = () => page.getByRole('region', { name: 'Hint' })
const news = () => page.getByRole('region', { name: 'New in this version' })
const line = (name: string) => page.getByRole('button', { name: new RegExp(`^${name} `) })
const search = () => page.getByRole('searchbox', { name: 'Search the functions' })
async function openList() {
  await openSettings(page, 'Help')
  await button(page, 'What Grabmux can do').click()
  await expect(heading()).toHaveText('What Grabmux can do')
}

test('finds a function by the words of people, and opens its place', async () => {
  await start(1)
  await openList()
  await expect(line('Follow a channel')).toBeVisible()
  await search().fill('dark mode')
  await expect(line('Follow a channel')).toHaveCount(0)
  await line('Theme').click()
  await expect(page.getByText('In Settings, under App.')).toBeVisible()
  await button(page, 'Open in Settings').click()
  // The line there is open already.
  const theme = page.getByRole('region', { name: 'Theme', exact: true })
  await expect(theme.locator('[aria-expanded]').first()).toHaveAttribute('aria-expanded', 'true')
  await openList()
  await search().fill('xylophone')
  await expect(page.getByText('No function has these words.')).toBeVisible()
})

test('every button of the list leads somewhere, also with the keyboard', async () => {
  test.slow()
  await start(1)
  await openList()
  const rows = page.locator('main li > button[aria-expanded]')
  const names = await rows.locator('span:first-child').allTextContents()
  expect(names.length).toBeGreaterThan(30)
  for (const name of names) {
    const row = rows.filter({ has: page.getByText(name, { exact: true }) })
    await row.focus()
    await page.keyboard.press('Enter')
    await expect(row).toHaveAttribute('aria-expanded', 'true')
    const open = page.locator('main li > div').getByRole('button', { name: /^Open / })
    if ((await open.count()) === 0) {
      // Its steps say how to get there.
      expect(await page.locator('main ol li').count(), name).toBeGreaterThan(1)
      await row.click()
      continue
    }
    const place = await open.textContent()
    await open.click()
    if (place === 'Open in Settings') {
      await expect(page.locator('main [aria-expanded=true]').first(), name).toBeVisible()
    } else await expect(button(page, 'What Grabmux can do'), name).toHaveCount(0)
    await expect(rows, name).toHaveCount(0)
    await openList()
  }
})

test('says how it works in the browser, with nothing added to the address', async () => {
  await start(1)
  await openList()
  await line('Theme').click()
  await button(page, 'How it works, in your browser').click()
  await expect.poll(opened).toEqual(['https://grabmux.app/help'])
})

test('shows one hint above the saved videos, and never again after Close', async () => {
  await start(30)
  // Nothing comes at the start.
  await expect(button(page, 'More: Kites 29')).toBeVisible()
  await expect(hint()).toHaveCount(0)
  await app.close()

  const database = new DatabaseSync(join(profile, 'grabmux.db'))
  database
    .prepare("UPDATE settings SET value = ? WHERE key = 'guide'")
    .run(JSON.stringify({ seen: '99.0.0', hasWatched: true }))
  database.close()
  await open()
  await button(page, 'Watch: Kites 29').click()
  await button(page, 'Back').click()
  await expect(hint()).toContainText(
    'You have 30 saved videos. Collections sort them, like folders.',
  )
  await hint().getByRole('button', { name: 'Close' }).click()
  await expect(hint()).toHaveCount(0)
  // The next one waits for another day, and this one does not come back.
  await openPart(page, 'Downloading')
  await openPart(page, 'Saved')
  await expect(hint()).toHaveCount(0)
})

test('opens what the hint is about', async () => {
  await start(1, { ended: ['collections'] })
  await button(page, 'Watch: Kites 0').click()
  await button(page, 'Back').click()
  await expect(hint()).toContainText('Press the arrow keys for the next video')
  await button(page, 'All keys').click()
  await expect(heading()).toHaveText('What Grabmux can do')
  await expect(page.getByLabel('Keys and mouse').getByText('Space')).toBeVisible()
  await button(page, 'Back').click()
  await expect(button(page, 'More: Kites 0')).toBeVisible()
  await expect(hint()).toHaveCount(0)
})

test('asks for a name when the hint makes a preset', async () => {
  const wish = { quality: { kind: 'audio' } }
  await start(1, { same: { wish, times: 2 } })
  await button(page, 'Watch: Kites 0').click()
  await button(page, 'Back').click()
  // It is not due yet, so the hint about the keys has its day.
  await expect(hint()).toContainText('arrow keys')
  await app.close()
  await start(1, { same: { wish, times: 3 }, ended: ['watch'] })
  await button(page, 'Watch: Kites 0').click()
  await button(page, 'Back').click()
  await button(page, 'Save as preset').click()
  await expect(panel(page)).toHaveAccessibleName('New preset')
  await expect(button(page, 'Delete preset')).toHaveCount(0)
  await panel(page).getByRole('textbox', { name: 'Name' }).fill('My sound')
  await panel(page).getByRole('button', { name: 'Save preset' }).click()
  await expect(panel(page)).toHaveCount(0)
  await openSettings(page, 'Saving', 'Presets')
  await expect(page.getByRole('main')).toContainText('My sound')
})

test('says once what an update brought, and shows it first', async () => {
  await start(1, { seen: '1.5.0' })
  await expect(news()).toContainText(/^New in this version: .+\./)
  await button(page, 'Show what is new').click()
  await expect(page.locator('main section').first()).toHaveAccessibleName('New in this version')
  await goHome(page)
  await expect(news()).toHaveCount(0)
  await app.close()
  await open()
  await expect(button(page, 'More: Kites 0')).toBeVisible()
  await expect(news()).toHaveCount(0)
})

test('says what a message means on its page of the website', async () => {
  await start(0)
  await expect(news()).toHaveCount(0)
  await pasteLink(page, linkOf('private_001'))
  await button(page, 'What this means, opens in your browser').click()
  await expect.poll(opened).toEqual(['https://grabmux.app/help/private'])
})

test('offers to follow a channel after its third video, and asks how', async () => {
  test.slow()
  const ids = ['works_00001', 'works_00002', 'works_00003']
  const videos = ids.map((id, index) => [id, { title: `Kites ${index}`, by: 'kites' }])
  const channel = { title: 'Kites - Videos', channel: 'Kites', listOf: 3, firstIds: ids }
  const engine = { ...Object.fromEntries(videos), '@kites/videos': channel } as Parameters<
    typeof fakeEngine
  >[1]
  app = await launchApp(newProfile(), [], fakeEngine(join(newProfile(), 'engine'), engine))
  page = await app.firstWindow()
  await button(page, 'I understand').click()
  await saveTo(app, page, newProfile())
  for (const [index, id] of ids.entries()) {
    await download(page, id)
    await expect(lastDownload(page)).toContainText('Saved and checked')
    await button(page, 'Close').click()
    await openPart(page, 'Saved')
    const text = 'You saved three videos from kites. Follow it, and Grabmux finds new ones.'
    if (index === 2) await expect(hint()).toContainText(text)
    else await expect(hint()).toHaveCount(0)
  }
  await hint().getByRole('button', { name: 'Follow' }).click()
  // Nothing is followed before the user has chosen how often.
  await expect(panel(page)).toContainText('Once a day')
  await expect(panel(page)).not.toContainText('You follow this channel.')
  await button(page, 'Follow').click()
  await expect(panel(page)).toContainText('You follow this channel.')
})

test('opens the collections from their hint', async () => {
  await start(30)
  await button(page, 'Watch: Kites 29').click()
  await button(page, 'Back').click()
  await button(page, 'Make a collection').click()
  await expect(panel(page)).toBeVisible()
  await expect(panel(page).getByLabel('Name of a new collection')).toBeVisible()
})

test('fits at 200%, also with a function unfolded', async () => {
  await start(1)
  await app.evaluate(({ BrowserWindow }) =>
    BrowserWindow.getAllWindows()[0]!.webContents.setZoomFactor(2),
  )
  await openList()
  await line('Follow a channel').click()
  await expect(button(page, 'Open Following')).toBeVisible()
  const beyond = () =>
    page.locator('main').evaluate((main) => {
      const width = document.documentElement.clientWidth
      return [...main.querySelectorAll('*')].filter(
        (one) => one.getBoundingClientRect().right > width + 1,
      ).length
    })
  expect(await beyond()).toBe(0)
})
