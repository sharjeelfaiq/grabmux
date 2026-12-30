import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Locator, type Page } from '@playwright/test'
import { fakeEngine } from './fake-engine'
import { ignoreOwnMouse, launchApp, newProfile } from './launch'
import { linkField } from './paste'
import { button, download, openPart, saveTo, savedTiles } from './screen'

// The title bar: its measures, what it keeps in a narrow window, and what lies below its field.
const videos = {
  works_00001: { title: 'Kites' },
  hangs_00001: { title: 'Boats' },
}
let app: ElectronApplication
let page: Page

test.beforeEach(async () => {
  app = await launchApp(newProfile(), [], fakeEngine(join(newProfile(), 'engine'), videos))
  page = await app.firstWindow()
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await saveTo(app, page, newProfile())
  await download(page, 'works_00001')
  await expect(await savedTiles(page)).toHaveCount(1)
})
test.afterEach(() => app.close())

const bar = () => page.locator('header').first()
const box = async (part: Locator) => (await part.boundingBox())!
/** The field together with its buttons. */
const wholeField = () => linkField(page).locator('xpath=..')
const setWidth = async (width: number) => {
  await app.evaluate(({ BrowserWindow }, width) => {
    const window = BrowserWindow.getAllWindows()[0]!
    // An enlarged window has still less room.
    window.setMinimumSize(1, 1)
    window.setContentSize(width, 500)
  }, width)
  await expect.poll(() => page.evaluate(() => innerWidth)).toBe(width)
}
/** What Windows leaves of the bar beside its own buttons. */
const free = () =>
  page.evaluate(() => {
    const { windowControlsOverlay: overlay } = navigator as unknown as {
      windowControlsOverlay: { getTitlebarAreaRect(): DOMRect }
    }
    return overlay.getTitlebarAreaRect().toJSON() as DOMRect
  })
const name = (part: string) => button(page, part).getByText(part, { exact: true })

test('is as high as the buttons of Windows, which fill it', async () => {
  const { height, y } = await box(bar())
  expect([y, height]).toEqual([0, 48])
  const ofWindows = await free()
  // Windows leaves the line of the window above them free.
  expect(Math.abs(ofWindows.y + ofWindows.height - height)).toBeLessThanOrEqual(1)
  for (const part of [button(page, 'Saved'), wholeField(), button(page, 'Paste')])
    expect(await box(part)).toMatchObject({ y: 4, height: 40 })
  // The window moves with the bar, but not with what can be pressed.
  const region = (part: Locator) =>
    part.evaluate((one) => getComputedStyle(one).getPropertyValue('app-region'))
  expect(await region(bar())).toBe('drag')
  for (const part of [
    button(page, 'Saved'),
    button(page, 'Settings'),
    wholeField().locator('xpath=..'),
  ])
    expect(await region(part)).toBe('no-drag')
})

test('empties its field with a button', async () => {
  const empty = button(page, 'Empty the field')
  await expect(empty).toHaveCount(0)
  await linkField(page).fill('kites')
  await empty.click()
  await expect(linkField(page)).toHaveValue('')
  await expect(linkField(page)).toBeFocused()
  await expect(empty).toHaveCount(0)
})

test('keeps the names of its parts in the smallest window, and shortens the field', async () => {
  await ignoreOwnMouse(app)
  const wide = (await box(wholeField())).width
  await setWidth(640)
  await expect(name('Saved')).toBeVisible()
  await expect(name('Downloading')).toBeVisible()
  expect((await box(wholeField())).width).toBeLessThan(wide)
  const settings = await box(button(page, 'Settings'))
  expect(settings.x + settings.width).toBeLessThanOrEqual((await free()).width)
  // With a percentage beside the names there is still room for a word.
  await download(page, 'hangs_00001')
  await openPart(page, 'Saved')
  await linkField(page).fill('kites')
  expect((await box(linkField(page))).width).toBeGreaterThan(70)
  // As if the window were enlarged. Then the icons say their name while they are pointed at.
  await setWidth(600)
  await expect(name('Saved')).toBeHidden()
  // Windows can still say late that its own mouse has left the window, and that takes the name away.
  await expect(async () => {
    await page.mouse.move(5, 300)
    await button(page, 'Saved').hover()
    await expect(page.locator('[popover=manual]')).toHaveText('Saved', { timeout: 3000 })
  }).toPass({ timeout: 15_000 })
})

test('shows below its field what was saved and the search, apart from each other', async () => {
  await linkField(page).fill('kites')
  const found = page.getByRole('menu', { name: 'Found for these words' })
  const [saved, search] = ['In Saved', 'Search'].map((name) =>
    found.getByRole('group', { name, exact: true }),
  )
  await expect(saved!.getByRole('menuitem')).toHaveText([/Kites/, 'Show 1 in Saved'])
  await expect(search!.getByRole('menuitem')).toHaveText('Search YouTube for “kites”')
  const above = await box(saved!)
  expect((await box(search!)).y - above.y - above.height).toBe(2)
  for (const width of [1180, 640, 400]) {
    await setWidth(width)
    const { x, width: own } = await box(found)
    expect(x).toBeGreaterThanOrEqual(0)
    expect(x + own).toBeLessThanOrEqual(width)
  }
  // Without saved ones, nothing stands above the search.
  await linkField(page).fill('zebra')
  await expect(saved!).toBeHidden()
  await expect(search!).toBeVisible()
})

test('is paler while another window is in front', async () => {
  const parts = [
    button(page, 'Grabmux, home'),
    page.getByRole('navigation', { name: 'Your videos' }),
  ]
  const say = (isInFront: boolean) =>
    page.evaluate((isInFront) => {
      document.hasFocus = () => isInFront
      window.dispatchEvent(new Event(isInFront ? 'focus' : 'blur'))
    }, isInFront)
  await say(false)
  for (const part of parts) await expect(part).toHaveCSS('opacity', '0.7')
  await say(true)
  for (const part of parts) await expect(part).toHaveCSS('opacity', '1')
})
