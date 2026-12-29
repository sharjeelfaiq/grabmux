import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { fakeEngine } from './fake-engine'
import { launchApp, newProfile } from './launch'
import { button, download, openPart, saveTo, savedTiles } from './screen'

// Watching in the window: what lies on the picture, and the three buttons that Windows draws.
let app: ElectronApplication
let page: Page

test.beforeEach(async () => {
  const videos = { works_00001: { title: 'Kites' } }
  app = await launchApp(newProfile(), [], fakeEngine(join(newProfile(), 'engine'), videos))
  page = await app.firstWindow()
  // Notes the colours that Windows' three buttons get.
  await app.evaluate(({ BrowserWindow, nativeTheme }) => {
    nativeTheme.themeSource = 'light'
    const window = BrowserWindow.getAllWindows()[0]!
    const set = window.setTitleBarOverlay.bind(window)
    window.setTitleBarOverlay = (colours) => {
      Object.assign(globalThis, { overlay: colours })
      set(colours)
    }
  })
  await saveTo(app, page, newProfile())
  await download(page, 'works_00001')
  await expect(await savedTiles(page)).toHaveCount(1)
})
test.afterEach(() => app.close())

const watch = () => page.getByRole('main', { name: 'Watch' })
const buttons = () => watch().locator('.quiet')
const open = () => button(page, 'Watch: Kites').click()
const overlay = () =>
  app.evaluate(() => (globalThis as { overlay?: { color: string } }).overlay?.color)
const middle = async () => {
  const box = (await watch().boundingBox())!
  return [box.x + box.width / 2, box.y + box.height / 2] as const
}

test('has a dark title bar as long as the video is open', async () => {
  const bar = page.getByRole('banner')
  const colour = () => bar.evaluate((bar) => getComputedStyle(bar).backgroundColor)
  const before = await colour()
  await open()
  await expect.poll(overlay).toBe('#0e100f')
  expect(await colour()).toBe('rgb(14, 16, 15)')
  await button(page, 'Back').click()
  await expect(watch()).toHaveCount(0)
  await expect.poll(overlay).toBe('#ffffff')
  expect(await colour()).toBe(before)
  await open()
  await expect.poll(overlay).toBe('#0e100f')
  // Also when another part is opened instead of going back.
  await openPart(page, 'Saved')
  await expect.poll(overlay).toBe('#ffffff')
})

test('gives every button on the picture a solid ground', async () => {
  await open()
  const seen = await buttons()
    .getByRole('button')
    .evaluateAll((all) =>
      all
        .filter((one) => one.checkVisibility() && one.querySelector('svg'))
        .map((one) => {
          const { backgroundColor, opacity } = getComputedStyle(one)
          const { width, height } = one.getBoundingClientRect()
          return { backgroundColor, opacity, isLarge: Math.min(width, height) >= 40 }
        }),
    )
  expect(seen.length).toBeGreaterThan(5)
  for (const one of seen)
    expect(one).toEqual({ backgroundColor: 'rgb(14, 16, 15)', opacity: '1', isLarge: true })
})

test('has a button for the whole screen at the right end', async () => {
  await open()
  const whole = button(page, 'Whole screen')
  const { x, width } = (await whole.boundingBox())!
  expect(x + width).toBeGreaterThan((await page.evaluate(() => innerWidth)) - 48)
  await whole.click()
  const isWhole = () => page.evaluate(() => document.fullscreenElement !== null)
  await expect.poll(isWhole).toBe(true)
  await page.mouse.move(...(await middle()), { steps: 5 })
  await button(page, 'Back to the window').click()
  await expect.poll(isWhole).toBe(false)
})

test('shows by its form whether a press plays or pauses', async () => {
  await open()
  await expect(button(page, 'Pause')).toHaveCSS('border-radius', '16px')
  await page.keyboard.press(' ')
  await expect(button(page, 'Play').first()).toHaveCSS('border-radius', '24px')
})

test('hides the buttons in the window too, but not from a screen reader', async () => {
  await open()
  await page.mouse.move(...(await middle()), { steps: 5 })
  await expect(buttons()).toHaveCSS('opacity', '0', { timeout: 10_000 })
  await page.keyboard.press('m')
  await expect(buttons()).toHaveCSS('opacity', '1')
  await expect(buttons()).toHaveCSS('opacity', '0', { timeout: 10_000 })
  await app.evaluate(({ app }) => app.setAccessibilitySupportEnabled(true))
  await expect(buttons()).toHaveCSS('opacity', '1')
  await app.evaluate(({ app }) => app.setAccessibilitySupportEnabled(false))
  await expect(buttons()).toHaveCSS('opacity', '0')
  await page.mouse.click(...(await middle()))
  await expect(buttons()).toHaveCSS('opacity', '1')
})
