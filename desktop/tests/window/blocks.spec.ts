import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Locator, type Page } from '@playwright/test'
import { fakeEngine } from './fake-engine'
import { launchApp, newProfile } from './launch'
import { button, download, openPart, openSettings, savedTiles, saveTo } from './screen'

// Rows that belong together are one block. What unfolds is in it, and each arrow says what a press does.
const videos = { works_00001: { title: 'Kites' } }
let app: ElectronApplication
let page: Page

test.beforeEach(async () => {
  app = await launchApp(newProfile(), [], fakeEngine(join(newProfile(), 'engine'), videos))
  page = await app.firstWindow()
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' })
})
test.afterEach(() => app.close())

const [GROUND, ROW] = ['rgb(239, 241, 237)', 'rgb(255, 255, 255)']
const box = async (part: Locator) => (await part.boundingBox())!
const setting = (name: string) => page.getByRole('region', { name, exact: true })
const line = (name: string) => setting(name).getByRole('button').first()
/** How far the first one ends above the second one. */
const gap = async (above: Locator, below: Locator) => {
  const { y, height } = await box(above)
  return Math.round((await box(below)).y - y - height)
}
/** The drawing of the arrow, and whether it is turned. */
const arrow = (part: Locator) =>
  part.locator('svg').evaluate((sign) => ({
    draws: sign.querySelector('path')!.getAttribute('d'),
    turned: getComputedStyle(sign).rotate,
  }))

test('stands on a toned ground in blocks of what belongs together', async () => {
  await openSettings(page, 'App')
  await expect(setting('App')).toHaveCSS('background-color', GROUND)
  await expect(line('Theme')).toHaveCSS('background-color', ROW)
  const names = await setting('App')
    .getByRole('region')
    .evaluateAll((all) => all.map((one) => one.getAttribute('aria-label')!))
  const gaps: number[] = []
  for (const [index, name] of names.slice(1).entries())
    gaps.push(await gap(setting(names[index]!), setting(name)))
  // Look; links, messages, sounds and closing; connections; the version.
  expect(gaps).toEqual([12, 2, 2, 2, 2, 12, 2, 2, 12])
  const block = setting('Notifications').locator('xpath=..')
  await expect(block).toHaveCSS('border-top-left-radius', '16px')
  await expect(line('Notifications')).toHaveCSS('border-top-left-radius', '4px')
})

test('unfolds in the same block, and shows which line is open', async () => {
  await openSettings(page, 'App')
  const closed = await arrow(line('Close button'))
  await line('Close button').click()
  const open = setting('Close button')
  await expect(open).toHaveCSS('border-top-left-radius', '16px')
  expect(await arrow(line('Close button'))).toEqual({ ...closed, turned: '180deg' })
  const unfolded = page.locator(
    `[id="${await line('Close button').getAttribute('aria-controls')}"]`,
  )
  expect(await gap(line('Close button'), unfolded)).toBe(2)
  const [around, inside] = [await box(open), await box(unfolded)]
  expect(inside.y + inside.height).toBeCloseTo(around.y + around.height, 0)
  // Closed again, it is a row like the others.
  await line('Close button').click()
  await expect(open).toHaveCSS('border-top-left-radius', '0px')
})

test('parts the switch of a line from its arrow, and only the switch switches', async () => {
  await openSettings(page, 'App')
  const sounds = page.getByRole('switch', { name: 'Sounds' })
  await expect(sounds).toBeChecked()
  const middle = await box(line('Sounds'))
  const [track, sign] = [
    await box(sounds.locator('xpath=..')),
    await box(line('Sounds').locator('svg')),
  ]
  const between = setting('Sounds').locator('.border-l')
  const { x } = await box(between)
  expect(x).toBeGreaterThan(track.x + track.width)
  expect(x).toBeLessThan(sign.x)
  // The words, the thin line and the arrow all unfold.
  for (const x of [middle.x + 40, (await box(between)).x, sign.x + 4]) {
    const wasOpen = await line('Sounds').getAttribute('aria-expanded')
    await page.mouse.click(x, middle.y + middle.height / 2)
    await expect(line('Sounds')).toHaveAttribute('aria-expanded', `${wasOpen === 'false'}`)
  }
  await expect(sounds).toBeChecked()
})

test('says with its arrow whether a line opens something here, a page or the browser', async () => {
  await openSettings(page, 'Help')
  const [here, next, outside] = await Promise.all(
    ['Feedback', 'Which sites work', 'Help, opens in your browser'].map(async (name) =>
      arrow(button(page, name)),
    ),
  )
  expect(new Set([here!.draws, next!.draws, outside!.draws]).size).toBe(3)
  await button(page, 'Which sites work').click()
  expect((await arrow(button(page, 'YouTube'))).draws).toBe(here!.draws)
  await openSettings(page, 'Help')
  await button(page, 'About and licences').click()
  // A licence opens in the program for texts.
  const licence = page.getByRole('button', { name: /^Read the FFmpeg licence/ })
  expect((await arrow(licence)).draws).toBe(outside!.draws)
})

test('shows the line of the keyboard inside a row, where the block does not cut it off', async () => {
  await openSettings(page, 'App')
  await line('Notifications').focus()
  await page.keyboard.press('Shift+Tab')
  await page.keyboard.press('Tab')
  await expect(line('Notifications')).toBeFocused()
  await expect(line('Notifications')).toHaveCSS('outline-width', '2px')
  await expect(line('Notifications')).toHaveCSS('outline-offset', '-2px')
})

test('has toned rows on a page without a ground', async () => {
  await saveTo(app, page, newProfile())
  await download(page, 'works_00001')
  await expect(await savedTiles(page)).toHaveCount(1)
  await openPart(page, 'Downloading')
  const following = page.getByRole('region', { name: 'Following' })
  await expect(following.getByRole('button')).toHaveCSS('background-color', GROUND)
  await following.getByRole('button').click()
  await expect(following).toContainText('Follow a channel, playlist or profile')
  await expect(following).toHaveCSS('border-top-left-radius', '16px')
})
