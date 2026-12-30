import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { fakeEngine } from './fake-engine'
import { launchApp, newProfile } from './launch'
import { button, download, lastDownload, openPart, openSettings, saveTo } from './screen'

// The real window and backend. Only yt-dlp is replaced.
let app: ElectronApplication
let page: Page

test.beforeEach(async () => {
  const videos = { works_00001: { title: 'Kites' } }
  app = await launchApp(newProfile(), [], fakeEngine(join(newProfile(), 'engine'), videos))
  page = await app.firstWindow()
  await saveTo(app, page, newProfile())
  await download(page, 'works_00001')
  await expect(lastDownload(page)).toContainText('Saved and checked')
  await button(page, 'Close').click()
  await openPart(page, 'Saved')
})
test.afterEach(() => app.close())

const tip = () => page.locator('[popover=manual]:popover-open')

/** As a hand does it. Windows reports no way for the first movement of all. */
async function restOn(name: string) {
  await button(page, name).hover()
  const { x, y, width, height } = (await button(page, name).boundingBox())!
  await page.mouse.move(x + width / 2 + 2, y + height / 2 + 2)
}

/**
 * Windows can say that the mouse has left the window although nobody moved it, and that takes the name
 * away. A hand would point at the button once more.
 */
const showsFor = (name: string, words: string) =>
  expect(async () => {
    await page.mouse.move(400, 500)
    await restOn(name)
    await expect(tip()).toHaveText(words, { timeout: 2000 })
  }).toPass({ timeout: 15_000 })

test('names a button without words for the mouse and for the keyboard', async () => {
  await page.clock.install()
  const showSettings = () => showsFor('Settings', 'Settings')
  await showSettings()
  const [name, place] = [(await tip().boundingBox())!, await button(page, 'Settings').boundingBox()]
  expect(name.y).toBeCloseTo(place!.y + place!.height + 4, 0)
  expect(name.x + name.width).toBeLessThanOrEqual(await page.evaluate(() => innerWidth))
  // It stays as long as the mouse rests there. The clock of the page jumps, because in six real seconds
  // Windows can report the mouse of the computer itself.
  await expect(async () => {
    await showSettings()
    await page.clock.runFor(6000)
    await expect(tip()).toHaveText('Settings', { timeout: 100 })
  }).toPass({ timeout: 25_000 })
  await page.keyboard.press('Escape')
  await expect(tip()).toHaveCount(0)

  // A name that is there already needs no second one.
  await page.getByRole('button', { name: 'Saved', exact: true }).hover()
  await page.waitForTimeout(800)
  await expect(tip()).toHaveCount(0)

  await page.mouse.move(400, 500)
  await button(page, 'Settings').focus()
  await page.keyboard.press('Shift+Tab')
  await page.keyboard.press('Tab')
  await expect(button(page, 'Settings')).toBeFocused()
  await expect(tip()).toHaveText('Settings')
  // The keyboard called it, so the mouse does not close it.
  await page.mouse.move(420, 520)
  await page.mouse.move(440, 540)
  await expect(tip()).toHaveText('Settings')
  await page.keyboard.press('Tab')
  await expect(tip()).toHaveCount(0)
})

test('says the keys of the page for watching, and lists them under Options', async () => {
  await button(page, 'Watch: Kites').click()
  await showsFor('Sound off', 'Sound off (M)')
  // The key does its work and closes the name.
  await page.keyboard.press('m')
  await expect(tip()).toHaveCount(0)
  await expect(button(page, 'Sound on')).toBeVisible()

  await button(page, 'Options').click()
  const options = page.getByRole('group', { name: 'Options' })
  await expect(options.getByText('Space bar')).toHaveCount(0)
  await options.getByRole('button', { name: 'Keys and mouse' }).click()
  await expect(options.getByText('Click, Space bar')).toBeVisible()
  await expect(options.getByText('5 seconds back or on')).toBeVisible()
  await restOn('Options')
  await page.waitForTimeout(800)
  await expect(tip()).toHaveCount(0)

  // The keyboard goes from one choice to the next one, and into the lines below them.
  await page.keyboard.press('Escape')
  await page.keyboard.press('Enter')
  await expect(options.getByRole('radio', { name: '1x' })).toBeFocused()
  await page.keyboard.press('ArrowDown')
  const after = options.getByRole('radiogroup', { name: 'After the video' })
  await expect(after.getByRole('radio', { checked: true })).toBeFocused()
  await page.keyboard.press('w')
  await expect(options.getByRole('menuitem', { name: 'Whole screen' })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(options).toBeHidden()
  await expect(button(page, 'Options')).toBeFocused()
})

test('says how the command for the terminal begins, and copies the example', async () => {
  await openSettings(page, 'App', 'Terminal')
  const terminal = page.getByRole('region', { name: 'Terminal', exact: true })
  await expect(terminal).toContainText(
    'Save videos by typing a command, for example in PowerShell.',
  )
  await expect(terminal.getByRole('button', { name: /^Terminal/ })).toContainText(/On|Off/)
  await terminal.getByRole('button', { name: 'Copy for Example' }).click()
  await expect(terminal).toContainText('Copied')
  const copied = await app.evaluate(({ clipboard }) => clipboard.readText())
  expect(copied).toBe('grabmux "https://www.youtube.com/watch?v=aqz-KE-bpKQ"')
})
