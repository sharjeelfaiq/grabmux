import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { fakeEngine } from './fake-engine'
import { launchApp, newProfile } from './launch'
import { linkField } from './paste'
import { button, download, savedTiles, saveTo } from './screen'

// The picture of a saved video grows into the page Watch and shrinks back. The other tests show that everything works
// without it, because they have no motion.
const TITLES = ['First video', 'Second video', 'Third video']
let app: ElectronApplication
let page: Page

test.beforeEach(async () => {
  const profile = newProfile()
  const videos = TITLES.map((title, index) => [`works_0000${index + 1}`, { title }] as const)
  app = await launchApp(profile, [], fakeEngine(join(profile, 'fake'), Object.fromEntries(videos)))
  page = await app.firstWindow()
  // The small pictures are from the internet, which a test does not ask.
  await app.evaluate(({ ipcMain }) => {
    ipcMain.removeHandler('picture:get')
    ipcMain.handle(
      'picture:get',
      () =>
        'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="320" height="180"%3E%3Crect width="320" height="180" fill="teal"/%3E%3C/svg%3E',
    )
  })
  await saveTo(app, page, newProfile())
  for (const [index, [id]] of videos.entries()) {
    await download(page, id)
    await expect(await savedTiles(page)).toHaveCount(index + 1)
  }
  // Until the pictures are there.
  await expect(page.locator('[data-saved] img[data-loaded]')).toHaveCount(3)
  await page.emulateMedia({ reducedMotion: 'no-preference' })
})
test.afterEach(() => app.close())

const setTimes = (time: string) =>
  page.evaluate((time) => {
    for (const name of ['fade', 'short', 'long'])
      document.documentElement.style.setProperty(`--motion-${name}`, time)
  }, time)
const watch = () => page.getByRole('main', { name: 'Watch' })
const title = () => watch().getByRole('heading')
/** Presses at once. Playwright would wait until nothing moves any more. */
const press = (name: string) => button(page, name).click({ force: true })
const copy = () => page.locator('[data-grows]')
const tile = (name: string) => button(page, `Watch: ${name}`).locator('[data-saved]')
type Box = { x: number; y: number; width: number; height: number }
const boxOf = async (one: ReturnType<typeof copy>): Promise<Box> => (await one.boundingBox())!
const isNear = (one: Box, other: Box, by = 12) =>
  (['x', 'y', 'width', 'height'] as const).every((side) => Math.abs(one[side] - other[side]) < by)
/** Moves everything to this part of its way, from 0 to 1. */
const goTo = (share: number) =>
  page.evaluate((share) => {
    for (const one of document.getAnimations()) {
      one.pause()
      one.currentTime = Number(one.effect!.getComputedTiming().endTime) * share
    }
  }, share)
const arrive = () =>
  page.evaluate(() => {
    for (const one of document.getAnimations())
      if (one.effect!.getComputedTiming().iterations !== Infinity) one.finish()
  })
const settle = async () => {
  await expect
    .poll(async () => {
      await arrive()
      return page.locator('.gone, [data-grows], .closing').count()
    })
    .toBe(0)
}

test('grows from its place to the place of the video, and shrinks back', async () => {
  await setTimes('30s')
  const place = await boxOf(tile('Second video'))
  await press('Watch: Second video')
  await expect(copy()).toHaveCount(1)
  await goTo(0)
  expect(isNear(await boxOf(copy()), place)).toBe(true)
  const shape = (box: Box) => box.width / box.height
  const stage = await boxOf(watch())
  await goTo(0.999)
  const whole = await boxOf(copy())
  // As large as it can be, in the same shape.
  expect(Math.min(stage.width - whole.width, stage.height - whole.height)).toBeLessThan(6)
  expect(shape(whole)).toBeCloseTo(shape(place), 1)
  // The page is there and can be used meanwhile, and nobody finds the list below it.
  await expect(title()).toHaveText('Second video')
  await expect(button(page, 'Settings')).toBeVisible()
  await expect(page.getByRole('list', { name: 'Saved videos' })).toHaveCount(0)
  await settle()
  await expect(title()).toHaveText('Second video')

  await page.keyboard.press('Escape')
  await expect(watch()).toHaveCount(0)
  await expect(copy()).toHaveCount(1)
  await goTo(0)
  expect(isNear(await boxOf(copy()), whole)).toBe(true)
  await goTo(0.999)
  expect(isNear(await boxOf(copy()), await boxOf(tile('Second video')))).toBe(true)
  // Another press counts at once.
  await press('Settings')
  await expect(page.getByRole('heading', { name: 'Settings', level: 1 })).toBeVisible()
  await settle()
})

test('goes back to the video that was watched last, and scrolls to it', async () => {
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.setSize(700, 420))
  await press('Watch: Third video')
  await settle()
  for (const name of ['Second video', 'First video']) {
    await page.keyboard.press('ArrowDown')
    await expect(title()).toHaveText(name)
  }
  await setTimes('30s')
  await press('Back')
  await expect(copy()).toHaveCount(1)
  await expect(tile('First video')).toBeInViewport({ ratio: 0.9 })
  await goTo(0.999)
  expect(isNear(await boxOf(copy()), await boxOf(tile('First video')))).toBe(true)
  await settle()
})

test('turns round in the middle of opening', async () => {
  await setTimes('30s')
  const place = await boxOf(tile('Third video'))
  await press('Watch: Third video')
  await goTo(0.3)
  const half = await boxOf(copy())
  expect(half.width).toBeGreaterThan(place.width)
  await page.keyboard.press('Escape')
  await expect(watch()).toHaveCount(0)
  await goTo(0)
  expect(isNear(await boxOf(copy()), half)).toBe(true)
  await goTo(0.999)
  expect(isNear(await boxOf(copy()), place)).toBe(true)
  await settle()
  await expect(await savedTiles(page)).toHaveCount(3)
})

test('takes the picture away when the user goes on to another video at once', async () => {
  await setTimes('30s')
  await press('Watch: Third video')
  await expect(copy()).toHaveCount(1)
  await page.keyboard.press('ArrowDown')
  await expect(title()).toHaveText('Second video')
  await expect(copy()).toHaveCount(0)
})

test('grows from a line that was found, and only fades without a place in the list', async () => {
  await setTimes('30s')
  await linkField(page).fill('first')
  const line = page
    .getByRole('group', { name: 'Saved videos with these words' })
    .locator('[data-saved]')
  await expect(line.locator('img')).toHaveCount(1)
  const place = await boxOf(line)
  await line.click({ force: true })
  await expect(copy()).toHaveCount(1)
  await goTo(0)
  const { x, width } = await boxOf(copy())
  expect([Math.round(x), Math.round(width)]).toEqual([Math.round(place.x), Math.round(place.width)])
  await settle()

  // The list shows something else meanwhile.
  await page.evaluate(() => document.querySelector('main')!.removeAttribute('data-picture'))
  await page.keyboard.press('Escape')
  await expect(page.locator('.closing')).toHaveCount(1)
  await expect(copy()).toHaveCount(0)
  await settle()
})

test('changes the page at once when Windows shall not show animations', async () => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await setTimes('30s')
  await press('Watch: Second video')
  await expect(title()).toHaveText('Second video')
  await expect(page.locator('.gone, [data-grows]')).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(page.locator('.closing')).toHaveCount(0)
  await expect(await savedTiles(page)).toHaveCount(3)
})
