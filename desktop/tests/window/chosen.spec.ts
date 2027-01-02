import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Locator, type Page } from '@playwright/test'
import { linkOf } from './fake-details'
import { fakeEngine } from './fake-engine'
import { launchApp, newProfile } from './launch'
import { pasteLines, pasteLink } from './paste'
import { button, download, openSettings, panel, partButton, saveTo, savedTiles } from './screen'

// One look for the part that is open, and one for what is chosen, wherever that is.
let app: ElectronApplication
let page: Page

test.beforeEach(async () => {
  const videos = { works_00001: { title: 'Kites' }, works_00002: { title: 'Boats' } }
  app = await launchApp(newProfile(), [], fakeEngine(join(newProfile(), 'engine'), videos))
  page = await app.firstWindow()
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' })
  await saveTo(app, page, newProfile())
})
test.afterEach(() => app.close())

const CHOSEN = 'rgb(255, 231, 163)'
const INK = 'rgb(18, 21, 18)'
const ROW = 'rgb(255, 255, 255)'
const NOTHING = 'rgba(0, 0, 0, 0)'
const groundOf = (part: Locator) => part.evaluate((part) => getComputedStyle(part).backgroundColor)
/** The corners at the start and at the end. */
const endsOf = (part: Locator) =>
  part.evaluate((part) => {
    const { borderTopLeftRadius, borderTopRightRadius } = getComputedStyle(part)
    return [borderTopLeftRadius, borderTopRightRadius].map((size) => parseFloat(size))
  })
/** What stands around a control that itself is not drawn. */
const rowOf = (control: Locator) => control.locator('xpath=ancestor::label')

test('has a round ground at the open part of the app and of Settings', async () => {
  await download(page, 'works_00001')
  await expect(await savedTiles(page)).toHaveCount(1)
  for (const [part, isOpen] of [
    ['Saved', true],
    ['Downloading', false],
  ] as const) {
    await page.mouse.move(2, 300)
    await expect(partButton(page, part)).toHaveCSS('background-color', isOpen ? CHOSEN : NOTHING)
    expect(await endsOf(partButton(page, part))).toEqual([20, 20])
  }
  await openSettings(page, 'App')
  await page.mouse.move(2, 600)
  const sections = page.getByRole('navigation', { name: 'Settings' }).getByRole('button')
  for (const section of await sections.all()) {
    const isOpen = (await section.textContent()) === 'App'
    await expect(section).toHaveCSS('background-color', isOpen ? CHOSEN : NOTHING)
  }
  await expect(partButton(page, 'Saved')).toHaveCSS('background-color', NOTHING)
})

test('shows one of a few as buttons that touch, and the arrow keys change it', async () => {
  await pasteLink(page, linkOf('works_00001'))
  const group = panel(page).getByRole('radiogroup', { name: 'What to save' })
  const [video, sound] = ['Video', 'Audio only'].map((name) =>
    group.getByRole('radio', { name, exact: true }),
  ) as [Locator, Locator]
  await expect(rowOf(video)).toHaveCSS('background-color', INK)
  // The group is round at its ends, and the chosen one on both sides.
  expect(await endsOf(rowOf(video))).toEqual([20, 20])
  expect(await endsOf(rowOf(sound))).toEqual([8, 20])
  const [first, second] = [await rowOf(video).boundingBox(), await rowOf(sound).boundingBox()]
  expect(first!.y).toBe(second!.y)
  expect(Math.round(second!.x - first!.x - first!.width)).toBe(2)
  await video.focus()
  await page.keyboard.press('ArrowRight')
  await expect(sound).toBeChecked()
  await expect(sound).toBeFocused()
  await expect(rowOf(sound)).toHaveCSS('background-color', INK)
  expect(await endsOf(rowOf(video))).toEqual([20, 8])
})

test('makes rows of choices that do not fit on one line, and a line again', async () => {
  await openSettings(page, 'App')
  await button(page, 'Theme Same as Windows').click()
  const group = page.getByRole('radiogroup', { name: 'Theme' })
  const radios = group.getByRole('radio')
  const lines = async () => {
    const tops = await Promise.all((await radios.all()).map((one) => rowOf(one).boundingBox()))
    // For a moment, a line that becomes rows is not there.
    if (tops.includes(null)) return 0
    return new Set(tops.map((box) => Math.round(box!.y))).size
  }
  /** The page as wide as in the smallest window at 200%, or as wide as the window. */
  const zoom = (isNarrow: boolean) =>
    app.evaluate(({ BrowserWindow }, isNarrow) => {
      const window = BrowserWindow.getAllWindows()[0]!
      window.webContents.setZoomFactor(isNarrow ? window.getContentSize()[0]! / 320 : 1)
    }, isNarrow)
  await expect(radios).toHaveCount(3)
  await expect.poll(lines).toBe(1)
  await zoom(true)
  await expect.poll(lines).toBe(3)
  await expect(rowOf(radios.first())).toHaveCSS('background-color', CHOSEN)
  await radios.first().focus()
  await page.keyboard.press('ArrowDown')
  await expect(group.getByRole('radio', { name: 'Light' })).toBeChecked()
  await zoom(false)
  await expect.poll(lines).toBe(1)
  await expect(group.getByRole('radio', { name: 'Light' })).toBeChecked()
})

test('gives a chosen row, picture and preset two signs', async () => {
  await download(page, 'works_00001')
  await download(page, 'works_00002')
  await expect(await savedTiles(page)).toHaveCount(2)
  await button(page, 'Watch: Kites').click({ modifiers: ['Control'] })
  const picture = (name: string) => page.getByRole('checkbox', { name: `Choose: ${name}` })
  const frames = (name: string) => picture(name).locator('.border-mark:not([data-off])')
  await expect(frames('Kites')).toHaveCSS('border-top-color', INK)
  await expect(frames('Boats')).toHaveCount(0)
  await expect(picture('Kites').locator('.grows:not([data-off]) > svg')).toHaveCount(1)
  await expect(picture('Boats').locator('.grows:not([data-off]) > svg')).toHaveCount(0)
  await page.keyboard.press('Escape')

  await pasteLink(page, linkOf('works_00001'))
  const rows = panel(page).getByRole('radiogroup', { name: 'Resolution' }).getByRole('radio')
  await rows.nth(1).check()
  await page.mouse.move(2, 300)
  for (const row of await rows.all()) {
    const isChosen = await row.isChecked()
    expect(await groundOf(rowOf(row))).toBe(isChosen ? CHOSEN : ROW)
    const mark = rowOf(row).locator('.rounded-full').first()
    expect(await groundOf(mark)).toBe(isChosen ? INK : NOTHING)
  }
  await button(page, 'Close').last().click()

  await pasteLines(page, linkOf('works_00001'), linkOf('works_00002'))
  const presets = panel(page).getByRole('group', { name: 'Presets' }).getByRole('button')
  await presets.first().click()
  await expect(presets.first()).toHaveAttribute('aria-pressed', 'true')
  await expect(presets.first()).toHaveCSS('background-color', CHOSEN)
  await expect(presets.first().locator('svg:not([data-off])')).toHaveCount(1)
  await expect(presets.nth(1)).toHaveAttribute('aria-pressed', 'false')
  await expect(presets.nth(1).locator('svg:not([data-off])')).toHaveCount(0)
})
