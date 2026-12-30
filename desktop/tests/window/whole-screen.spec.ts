import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { fakeEngine } from './fake-engine'
import { launchApp, newProfile } from './launch'
import { button, download, panel, savedTiles, saveTo } from './screen'

// A video on the whole screen, in the real window.
let app: ElectronApplication
let page: Page
test.beforeEach(async () => {
  const videos = { works_00001: { title: 'Kites' }, works_00002: { title: 'Boats' } }
  app = await launchApp(newProfile(), [], fakeEngine(newProfile(), videos))
  page = await app.firstWindow()
  await saveTo(app, page, newProfile())
  for (const [index, id] of Object.keys(videos).entries()) {
    await download(page, id)
    await expect(await savedTiles(page)).toHaveCount(index + 1)
  }
  await button(page, 'Watch: Boats').click()
  await expect.poll(isPlaying).toBe(true)
})
test.afterEach(() => app.close())

const watch = () => page.getByRole('main', { name: 'Watch' })
const isPlaying = () =>
  watch()
    .locator('video:not([aria-hidden=true])')
    .evaluate((video) => !(video as HTMLVideoElement).paused)
const options = () => page.getByRole('group', { name: 'Options' })
/** Where the window is, and whether it is as large as the screen that it is on. */
const window = () =>
  app.evaluate(({ BrowserWindow, screen }) => {
    const [window] = BrowserWindow.getAllWindows()
    const bounds = window!.getBounds()
    const { bounds: whole } = screen.getDisplayMatching(bounds)
    // Chromium takes one line of points away while another window has the keyboard, as another test beside this one.
    const isAsHigh = bounds.height >= whole.height - 1
    return { bounds, isWhole: bounds.width === whole.width && isAsHigh }
  })
/** The page Watch fills the window, and nothing lies above it. */
const isAlone = () =>
  watch().evaluate((main) => {
    const { top, width, height } = main.getBoundingClientRect()
    return top === 0 && width === innerWidth && height === innerHeight
  })
const isWhole = async () => (await window()).isWhole && (await isAlone())
const middle = async (share = 0.5) => {
  const box = (await watch().boundingBox())!
  return [box.x + box.width * share, box.y + box.height / 2] as const
}
const doubleClick = async () => page.mouse.dblclick(...(await middle()))

test('fills the screen with a double click and the keys, and comes back to the same place', async () => {
  const before = await window()
  expect(before.isWhole).toBe(false)
  const ways = [
    [doubleClick, doubleClick],
    [() => page.keyboard.press('f'), () => page.keyboard.press('f')],
    [() => page.keyboard.press('F11'), () => page.keyboard.press('Escape')],
    [() => page.keyboard.press('f'), () => page.keyboard.press('Alt+ArrowLeft')],
  ] as const
  for (const [go, comeBack] of ways) {
    await go()
    await expect.poll(isWhole).toBe(true)
    expect(await isPlaying()).toBe(true)
    await comeBack()
    await expect.poll(async () => (await window()).bounds).toEqual(before.bounds)
    await expect.poll(isAlone).toBe(false)
    await expect(watch()).toBeVisible()
    expect(await isPlaying()).toBe(true)
  }
  // Paused, it stays paused.
  await page.keyboard.press(' ')
  await doubleClick()
  await expect.poll(isWhole).toBe(true)
  expect(await isPlaying()).toBe(false)
})

test('has a second way in Options, which names the key', async () => {
  await button(page, 'Options').click()
  const entry = options().getByRole('menuitem', { name: 'Whole screen' })
  await expect(entry).toHaveAttribute('aria-keyshortcuts', 'F')
  await expect(entry).toContainText('F')
  await entry.click()
  await expect.poll(isWhole).toBe(true)
  await expect(options()).toBeHidden()
  await page.mouse.move(...(await middle()))
  await button(page, 'Options').click()
  await options().getByRole('menuitem', { name: 'Back to the window' }).click()
  await expect.poll(isWhole).toBe(false)
})

test('hides the buttons and the pointer while nobody moves it', async () => {
  const buttons = watch().locator('.quiet')
  // A button that was clicked has the keyboard, and is no reason to stay.
  await button(page, 'Sound off').click()
  await page.keyboard.press('f')
  await expect.poll(isWhole).toBe(true)
  await expect(buttons).toHaveCSS('opacity', '0', { timeout: 10_000 })
  await expect(watch()).toHaveCSS('cursor', 'none')
  // As a hand does it. The first event after the screen has changed can tell of no way at all.
  await page.mouse.move(...(await middle(0.4)), { steps: 5 })
  await expect(buttons).toHaveCSS('opacity', '1')
  await expect(watch()).toHaveCSS('cursor', 'auto')

  // They stay while the video is paused, while a menu is open, and while the keyboard is on one of them.
  const stays = async () => {
    await page.waitForTimeout(4000)
    await expect(buttons).toHaveCSS('opacity', '1')
  }
  await page.mouse.click(...(await middle()))
  await stays()
  await page.mouse.click(...(await middle()))
  await page.mouse.click(...(await middle()), { button: 'right' })
  await expect(options()).toBeVisible()
  await stays()
  await page.keyboard.press('Escape')
  await expect(options()).toBeHidden()
  // Escape has closed only the menu.
  expect(await isWhole()).toBe(true)
  await page.keyboard.press('Tab')
  await stays()
  // Also after the same button has paused the video and played it again.
  await button(page, 'Pause').focus()
  await page.keyboard.press(' ')
  await page.keyboard.press(' ')
  await expect.poll(isPlaying).toBe(true)
  await stays()
})

test('knows the other touches of the page there too', async () => {
  await page.keyboard.press('f')
  await expect.poll(isWhole).toBe(true)
  const rate = () =>
    watch()
      .locator('video:not([aria-hidden=true])')
      .evaluate((video) => (video as HTMLVideoElement).playbackRate)
  await page.mouse.move(...(await middle(0.05)))
  await page.mouse.down()
  await expect.poll(rate).toBe(2)
  await page.mouse.up()
  await expect.poll(rate).toBe(1)
  await page.mouse.wheel(0, 120)
  await expect(watch().getByRole('heading')).toHaveText('Kites')
  expect(await isWhole()).toBe(true)
})

test('opens a question there, and ends when the page is left', async () => {
  const before = await window()
  await page.keyboard.press('f')
  await expect.poll(isWhole).toBe(true)
  await page.mouse.click(...(await middle()), { button: 'right' })
  await options().getByRole('menuitem', { name: 'Delete file' }).click()
  await expect(panel(page)).toBeVisible()
  await expect(panel(page).getByRole('button').first()).toBeInViewport()
  await page.keyboard.press('Escape')
  await expect(panel(page)).toHaveCount(0)
  expect(await isWhole()).toBe(true)
  await button(page, 'Back').click()
  await expect(watch()).toHaveCount(0)
  await expect.poll(async () => (await window()).bounds).toEqual(before.bounds)
})

test('hides and closes from the whole screen', async () => {
  const close = () => app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.close())
  const whenClosed = (whenClosed: 'hide' | 'exit') =>
    page.evaluate((whenClosed) => grabmux.setSettings({ whenClosed }), whenClosed)
  await whenClosed('hide')
  await page.keyboard.press('f')
  await expect.poll(isWhole).toBe(true)
  await close()
  const isVisible = () =>
    app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.isVisible())
  await expect.poll(isVisible).toBe(false)
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.show())
  await expect.poll(isVisible).toBe(true)
  await whenClosed('exit')
  const closed = page.waitForEvent('close')
  await close()
  await closed
})

test('uses the screen on which the window is', async () => {
  const other = await app.evaluate(({ BrowserWindow, screen }) => {
    const first = screen.getPrimaryDisplay()
    const other = screen.getAllDisplays().find(({ id }) => id !== first.id)
    if (other) {
      const { x, y } = other.workArea
      BrowserWindow.getAllWindows()[0]!.setPosition(x + 20, y + 20)
    }
    return other?.bounds
  })
  test.skip(!other, 'This computer has one screen')
  await page.keyboard.press('f')
  await expect.poll(async () => (await window()).bounds).toEqual(other)
})
