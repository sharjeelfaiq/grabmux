import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Locator, type Page } from '@playwright/test'
import { linkOf } from './fake-details'
import { fakeEngine } from './fake-engine'
import { findFaults } from './faults'
import { launchApp, newProfile } from './launch'
import { fullProfile, SAVED } from './many-videos'
import { linkField, pasteLines, pasteLink } from './paste'
import {
  button,
  download,
  downloadButton,
  openPart,
  openSettings,
  panel,
  savedTiles,
  saveTo,
  showOptions,
  stop,
  useMenu,
} from './screen'

// From the smallest window at 200% zoom to a large one. In the smallest, a page has a width of 320.
let app: ElectronApplication
let page: Page
const videos = {
  works_00001: { title: 'Kites over the harbour' },
  hangs_00001: { title: 'Boats', download: 'hang' as const },
  subtitled01: { title: 'Birds of prey', subtitles: { en: 'Hello', de: 'Hallo' } },
  PLshort_0000001: { title: 'Short films', listOf: 8 },
}

const start = async (profile: string) => {
  app = await launchApp(profile, [], fakeEngine(join(newProfile(), 'engine'), videos))
  page = await app.firstWindow()
  // Grabmux gives the window the size it had before once the page is there. Only then can a test change it.
  await page.waitForLoadState()
  await page.emulateMedia({ reducedMotion: 'reduce' })
}
test.afterEach(() => app.close())

const setSize = async (width: number, height: number, zoom = 1) => {
  await app.evaluate(
    ({ BrowserWindow }, [width, height, zoom]) => {
      const window = BrowserWindow.getAllWindows()[0]!
      window.setContentSize(width!, height!)
      window.webContents.setZoomFactor(zoom!)
    },
    [width, height, zoom],
  )
  await expect.poll(() => page.evaluate(() => innerWidth)).toBe(Math.round(width / zoom))
}
const SIZES = [
  { name: '320 wide, the smallest window at 200%', size: [640, 440, 2] },
  { name: '427 wide, the smallest window at 150%', size: [640, 440, 1.5] },
  { name: '512 wide, the smallest window at 125%', size: [640, 440, 1.25] },
  { name: '640 wide, the smallest window', size: [640, 440, 1] },
  { name: '1280 wide', size: [1280, 800, 1] },
  { name: '1920 wide', size: [1920, 1040, 1] },
] as const
const box = async (part: Locator) => (await part.boundingBox())!

for (const { name, size } of SIZES)
  test(`covers nothing and cuts nothing: ${name}`, async () => {
    await start(newProfile())
    const [width, height, zoom] = size
    const look = async (where: string) =>
      expect.poll(() => findFaults(page), { message: where }).toEqual([])
    await setSize(width, height, zoom)
    await look('the first page')
    await saveTo(app, page, newProfile())
    await download(page, 'works_00001')
    await expect(await savedTiles(page)).toHaveCount(1)
    await look('Saved')
    await button(page, 'Watch: Kites over the harbour').click({ modifiers: ['Control'] })
    await look('Saved, with one chosen')
    await page.keyboard.press('Escape')
    await button(page, 'More: Kites over the harbour').click()
    await look('the menu of a video')
    await page.keyboard.press('Escape')
    await download(page, 'hangs_00001')
    await expect(button(page, 'Cancel: Boats')).toBeVisible()
    await look('Downloading')
    await stop(page, 'Boats')
    await openPart(page, 'Saved')
    await button(page, 'Watch: Kites over the harbour').click()
    await expect(button(page, 'Options')).toBeVisible()
    await look('watching')
    await page.keyboard.press('Escape')
    await useMenu(page, 'Kites over the harbour', 'Listen only')
    const player = button(page, 'Show player: Kites over the harbour')
    await expect(player).toBeVisible()
    await look('listening')
    await player.click()
    await look('the player')
    await page.keyboard.press('Escape')
    await button(page, 'Stop listening').click()
    for (const group of ['Saving', 'Internet', 'App', 'Lists', 'Help'] as const) {
      await openSettings(page, group)
      await look(`Settings, ${group}`)
    }
    await button(page, 'What Grabmux can do').click()
    await look('the functions')
    await openSettings(page, 'Saving', 'Quality', 'Names and folders')
    await look('Settings, unfolded')
    await pasteLink(page, linkOf('subtitled01'))
    await expect(panel(page)).toContainText('Birds of prey')
    await look('a video')
    await showOptions(page)
    await look('its options')
    await page.keyboard.press('Escape')
    await page.keyboard.press('Escape')
    await pasteLink(page, 'https://www.youtube.com/playlist?list=PLshort_0000001')
    await expect(panel(page).getByRole('list', { name: 'Videos of the list' })).toBeVisible()
    await look('a playlist')
    await page.keyboard.press('Escape')
    await pasteLines(page, linkOf('works_00001'), linkOf('hangs_00001'))
    await expect(panel(page)).toContainText('2 videos for the queue')
    await look('several links')
  })

test('saves a video in the smallest window at 200%', async () => {
  await start(newProfile())
  await saveTo(app, page, newProfile())
  await download(page, 'works_00001')
  await expect(await savedTiles(page)).toHaveCount(1)
  await setSize(640, 440, 2)
  // A line of its own for the link, as wide as the window.
  const field = await box(linkField(page))
  expect(field.width).toBeGreaterThan(150)
  expect(field.y).toBeGreaterThan((await box(button(page, 'Settings'))).y + 30)
  await pasteLink(page, linkOf('subtitled01'))
  const choices = panel(page).getByRole('radio', { name: /^720p/ })
  await choices.check()
  // The panel fills the window, and what stands below the choices scrolls with them.
  expect((await box(panel(page))).width).toBe(320)
  await expect(downloadButton(page)).not.toBeInViewport({ ratio: 1 })
  await downloadButton(page).click()
  await expect(panel(page)).toHaveCount(0)
  await openPart(page, 'Saved')
  await expect(page.getByText(/^2 files, /)).toBeVisible()
})

test('keeps Download in view where the window is high enough', async () => {
  await start(newProfile())
  await setSize(640, 440)
  await pasteLink(page, linkOf('subtitled01'))
  await expect(downloadButton(page)).toBeInViewport({ ratio: 1 })
  await panel(page)
    .getByRole('button', { name: /^Options/ })
    .scrollIntoViewIfNeeded()
  await expect(downloadButton(page)).toBeInViewport({ ratio: 1 })
})

test('has the parts of Settings above the lines in a narrow window, and beside them in others', async () => {
  await start(newProfile())
  await openSettings(page, 'App')
  const parts = page.getByRole('navigation', { name: 'Settings' })
  const lines = page.getByRole('region', { name: 'App', exact: true })
  for (const [width, zoom] of [
    [640, 2],
    [640, 1.1],
  ] as const) {
    await setSize(width, 440, zoom)
    const [above, below] = [await box(parts), await box(lines)]
    expect(above.y + above.height).toBeLessThan(below.y)
    // All five stand on one line.
    expect(above.height).toBeCloseTo(40, 1)
  }
  await setSize(640, 440)
  expect((await box(parts)).x + (await box(parts)).width).toBeLessThan((await box(lines)).x)
  // What is chosen stands below its name before it would be cut to a few letters.
  const theme = page.getByRole('region', { name: 'Theme' }).getByRole('button')
  await setSize(640, 440, 2)
  const [name, value] = [theme.getByText('Theme'), theme.getByText('Same as Windows')]
  expect((await box(value)).y).toBeGreaterThan((await box(name)).y + 10)
  expect(await value.evaluate((one) => one.scrollWidth - one.clientWidth)).toBeLessThanOrEqual(0)
})

test('puts a readable column in the middle of a wide window, and lets pictures fill it', async () => {
  await start(newProfile())
  await saveTo(app, page, newProfile())
  await download(page, 'works_00001')
  await expect(await savedTiles(page)).toHaveCount(1)
  await setSize(1920, 1040)
  /** Its width, when as much is free at its left as at its right. */
  const centred = async (part: Locator) => {
    const { x, width } = await box(part)
    const all = await page.getByRole('main').evaluate((main) => main.clientWidth)
    expect(Math.abs(x - (all - x - width))).toBeLessThanOrEqual(1)
    return width
  }
  const list = page.getByRole('list', { name: 'Saved videos', exact: true })
  expect((await box(list)).width).toBeGreaterThan(1800)
  await openPart(page, 'Downloading')
  expect(await centred(page.locator('main > div').last())).toBe(1100)
  await openSettings(page, 'Help')
  expect((await box(page.getByRole('region', { name: 'Help', exact: true }))).width).toBe(720)
  expect(await centred(page.locator('main > div'))).toBe(944)
  await button(page, 'Which sites work').click()
  expect(await centred(page.locator('main > div'))).toBe(720)
})

test('keeps the page and the place on it when the size changes', async () => {
  await start(await fullProfile())
  await openPart(page, 'Saved')
  const main = page.getByRole('main')
  /** The first video that is whole in view. */
  const first = () =>
    main.evaluate((main) => {
      const { top } = main.getBoundingClientRect()
      const tiles = [...main.querySelectorAll('[aria-posinset]')]
      const one = tiles.find((tile) => tile.getBoundingClientRect().top >= top)
      return Number(one?.getAttribute('aria-posinset') ?? 0)
    })
  await setSize(1180, 740)
  await main.evaluate((main) => (main.scrollTop = main.scrollHeight / 2))
  await expect.poll(first).toBeGreaterThan(SAVED / 3)
  const before = await first()
  for (const size of [
    [1920, 1040],
    [640, 440, 2],
    [640, 440],
    [1180, 740],
  ] as const) {
    await setSize(...(size as [number, number]))
    // Within a row or two, because other videos stand beside it now.
    await expect.poll(async () => Math.abs((await first()) - before)).toBeLessThan(20)
  }
  // On a page with text, it is the line that was at the top.
  await openSettings(page, 'Help')
  await button(page, 'What Grabmux can do').click()
  const lines = page.locator('main li > button')
  const nearTop = () =>
    lines.evaluateAll((all) => {
      const { top } = document.querySelector('main')!.getBoundingClientRect()
      return all.findIndex((one) => one.getBoundingClientRect().top >= top)
    })
  await main.evaluate((main) => (main.scrollTop = main.scrollHeight / 2))
  await expect.poll(nearTop).toBeGreaterThan(10)
  // The page hears of its new place only with the next picture, and nobody changes the window before that.
  await page.evaluate(
    () => new Promise((done) => requestAnimationFrame(() => setTimeout(done, 50))),
  )
  const line = await nearTop()
  await setSize(640, 440, 2)
  await expect.poll(async () => Math.abs((await nearTop()) - line)).toBeLessThanOrEqual(1)
  await expect(page.getByRole('heading', { name: 'What Grabmux can do' })).toHaveCount(1)
})
