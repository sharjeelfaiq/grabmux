import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Locator, type Page } from '@playwright/test'
import { fakeEngine } from './fake-engine'
import { launchApp, newProfile } from './launch'
import {
  menuLine,
  button,
  download,
  lastDownload,
  openPart,
  panel,
  savedTiles,
  saveTo,
  useMenu,
} from './screen'

// The real window and backend. Only yt-dlp is replaced.
const titles = ['Kites', 'Boats', 'Hills']
let app: ElectronApplication
let page: Page

test.beforeEach(async () => {
  const videos = titles.map((title, index) => [`works_0000${index + 1}`, { title }])
  const programs = fakeEngine(join(newProfile(), 'engine'), Object.fromEntries(videos))
  app = await launchApp(newProfile(), [], programs)
  page = await app.firstWindow()
  await saveTo(app, page, newProfile())
  for (const index of titles.keys()) {
    await download(page, `works_0000${index + 1}`)
    await expect(lastDownload(page)).toContainText('Saved and checked')
    await button(page, 'Close').click()
  }
  await openPart(page, 'Saved')
})
test.afterEach(() => app.close())

const watch = () => page.getByRole('main', { name: 'Watch' })
const title = () => watch().getByRole('heading')
const heart = () => button(page, 'Favourite')
const line = () => page.getByRole('group', { name: 'Collections' })
const isPlaying = () =>
  watch()
    .locator('video:not([aria-hidden=true])')
    .evaluate((video: HTMLVideoElement) => !video.paused)

test('marks a video while it plays, and shows and plays only the favourites', async () => {
  await expect(line()).toHaveCount(0)
  await button(page, 'Watch: Hills').click()
  await expect(heart()).toHaveAttribute('aria-pressed', 'false')
  await expect.poll(isPlaying).toBe(true)
  await heart().click()
  await expect(heart()).toHaveAttribute('aria-pressed', 'true')
  expect(await isPlaying()).toBe(true)
  // The key does the same.
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('ArrowDown')
  await expect(title()).toHaveText('Kites')
  await page.keyboard.press('h')
  await expect(heart()).toHaveAttribute('aria-pressed', 'true')
  await button(page, 'Back').click()

  await expect(line().getByRole('button')).toHaveText(['Everything', 'Favourites'])
  await expect(button(page, 'Watch: Hills, favourite')).toBeVisible()
  await line().getByRole('button', { name: 'Favourites' }).click()
  await expect(await savedTiles(page)).toContainText(['Hills', 'Kites'])
  await expect(await savedTiles(page)).toHaveCount(2)
  await button(page, 'Watch: Hills, favourite').click()
  await page.keyboard.press('ArrowDown')
  await expect(title()).toHaveText('Kites')
  await expect(button(page, 'Next video')).toBeDisabled()
  // Taking the mark back leaves the video where it is until the user is done.
  await heart().click()
  await expect(heart()).toHaveAttribute('aria-pressed', 'false')
  await expect(title()).toHaveText('Kites')
  await button(page, 'Back').click()
  await expect(await savedTiles(page)).toHaveCount(1)
  await useMenu(page, 'Hills', 'Remove from favourites')
  await expect(await savedTiles(page)).toHaveCount(0)
  await line().getByRole('button', { name: 'Everything' }).click()
  await expect(await savedTiles(page)).toHaveCount(3)
  await expect(line()).toHaveCount(0)
})

test('marks in the menu, and has a place of its own among the collections', async () => {
  await useMenu(page, 'Boats', 'Add to favourites')
  await expect(button(page, 'Watch: Boats, favourite')).toBeVisible()
  await button(page, 'Edit collections').click()
  const newName = panel(page).getByRole('textbox', { name: 'Name of a new collection' })
  await newName.fill('favourites')
  await newName.press('Enter')
  await expect(panel(page).getByRole('alert')).toHaveText(
    'You have a collection with this name already.',
  )
  await panel(page)
    .getByRole('button', { name: /^Favourites/ })
    .click()
  await expect(panel(page)).toContainText('1 video chosen')
  for (const name of ['Move up', 'Remove collection']) {
    await expect(button(page, name)).toHaveCount(0)
  }
  await expect(panel(page).getByRole('textbox', { name: 'Name', exact: true })).toHaveCount(0)
  await panel(page).getByRole('checkbox', { name: /Kites/ }).check()
  await button(page, 'Save choice').click()
  await expect(button(page, 'Watch: Kites, favourite')).toBeVisible()
})

/** Where it is once the page has slid in. On a slow PC the slide may not have begun yet. */
async function stillBox(one: Locator) {
  const place = () => one.evaluate((element) => element.getBoundingClientRect().x)
  await expect
    .poll(async () => {
      const before = await place()
      await page.waitForTimeout(300)
      return (
        (await place()) === before && page.evaluate(() => document.getAnimations().length === 0)
      )
    })
    .toBe(true)
  return (await one.boundingBox())!
}

test('plays fast beside the buttons, and loses a favourite whose file is deleted', async () => {
  await button(page, 'Watch: Hills').click()
  await expect.poll(isPlaying).toBe(true)
  const rate = () =>
    watch()
      .locator('video:not([aria-hidden=true])')
      .evaluate((video: HTMLVideoElement) => video.playbackRate)
  const options = await stillBox(button(page, 'Options'))
  // Windows ends the press when the real pointer moves or another window opens above this one.
  await expect(async () => {
    await page.mouse.up()
    await page.mouse.move(options.x + options.width + 10, options.y + options.height / 2)
    await page.mouse.down()
    await expect.poll(rate, { timeout: 2000 }).toBe(2)
  }).toPass({ timeout: 15_000 })
  await page.mouse.up()
  await expect.poll(rate).toBe(1)
  // A button keeps its own touch.
  const { x, y, width, height } = (await heart().boundingBox())!
  await page.mouse.move(x + width / 2, y + height / 2)
  await page.mouse.down()
  await page.waitForTimeout(800)
  expect(await rate()).toBe(1)
  await page.mouse.up()
  await expect(heart()).toHaveAttribute('aria-pressed', 'true')
  expect(await isPlaying()).toBe(true)

  await button(page, 'Options').click()
  await menuLine(page, 'Delete file').click()
  await button(page, 'Delete the file').click()
  await expect(title()).toHaveText('Boats')
  await expect(heart()).toHaveAttribute('aria-pressed', 'false')
  await button(page, 'Back').click()
  await expect(line()).toHaveCount(0)
})

test('keeps the buttons apart in each size of the window', async () => {
  await button(page, 'Watch: Hills').click()
  const names = ['Favourite', 'Show in folder', 'Collections', 'Options']
  const others = ['Back', 'Sound off', 'Video before this one', 'Next video', 'Pause']
  for (const [width, height, isRow] of [
    [1180, 900, false],
    [640, 440, true],
  ] as const) {
    await app.evaluate(
      ({ BrowserWindow }, size) => BrowserWindow.getAllWindows()[0]!.setSize(...size),
      [width, height] as [number, number],
    )
    const boxOf = async (name: string) => (await button(page, name).boundingBox())!
    await expect
      .poll(async () => {
        const [first, last] = [await boxOf(names[0]!), await boxOf(names[3]!)]
        return isRow ? first.y === last.y : first.x === last.x
      })
      .toBe(true)
    const boxes = await Promise.all([...names, ...others].map(boxOf))
    for (const box of boxes.slice(0, names.length)) {
      expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(48)
    }
    for (const [index, a] of boxes.entries()) {
      for (const b of boxes.slice(index + 1)) {
        const isApart =
          a.x + a.width <= b.x ||
          b.x + b.width <= a.x ||
          a.y + a.height <= b.y ||
          b.y + b.height <= a.y
        expect(isApart, `${width} by ${height}`).toBe(true)
      }
    }
    // The menu opens above its button, and all of it can be reached.
    await button(page, 'Options').click()
    const menu = page.getByRole('group', { name: 'Options' })
    await menu.getByRole('menuitem', { name: 'Delete file' }).scrollIntoViewIfNeeded()
    for (const name of ['Listen only', 'Delete file']) {
      await expect(menu.getByRole('menuitem', { name })).toBeInViewport({ ratio: 0.9 })
    }
    await page.keyboard.press('Escape')
  }
})
