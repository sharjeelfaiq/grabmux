import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Locator, type Page } from '@playwright/test'
import { linkOf } from './fake-details'
import { fakeEngine } from './fake-engine'
import { launchApp, newProfile } from './launch'
import { linkField, pasteLink } from './paste'
import {
  button,
  download,
  menuLine,
  openOption,
  openSettings,
  panel,
  saveTo,
  savedTiles,
  showOptions,
  useMenu,
} from './screen'

// What a button says about itself: its size, that it is pressed, that it is on, and that it cannot be used.
let app: ElectronApplication
let page: Page

test.beforeEach(async () => {
  const videos = { works_00001: { title: 'Kites' } }
  app = await launchApp(newProfile(), [], fakeEngine(join(newProfile(), 'engine'), videos))
  page = await app.firstWindow()
  await saveTo(app, page, newProfile())
})
test.afterEach(() => app.close())

/** A colour of the design in the theme of now, as the page says colours. */
const colour = (name: string) =>
  page.evaluate((name) => {
    const probe = document.body.appendChild(document.createElement('i'))
    probe.style.color = `var(--color-${name})`
    const { color } = getComputedStyle(probe)
    probe.remove()
    return color
  }, name)
const heightOf = async (part: Locator) => Math.round((await part.boundingBox())!.height)

test('has three heights, and fields are as high as buttons', async () => {
  await download(page, 'works_00001')
  await expect(await savedTiles(page)).toHaveCount(1)
  await button(page, 'More: Kites').click()
  expect(await heightOf(button(page, 'More: Kites'))).toBe(40)
  expect(await heightOf(menuLine(page, 'Delete file: Kites'))).toBe(36)
  await menuLine(page, 'Delete file: Kites').click()
  expect(await heightOf(button(page, 'Keep the file'))).toBe(40)
  await page.keyboard.press('Escape')
  await useMenu(page, 'Kites', 'Remove from list')
  expect(await heightOf(button(page, 'Undo'))).toBe(36)

  await pasteLink(page, linkOf('works_00001'))
  expect(await heightOf(panel(page).getByRole('button', { name: /^Download/ }))).toBe(48)
  await showOptions(page)
  await openOption(page, 'Name')
  expect(await heightOf(panel(page).getByRole('textbox').first())).toBe(40)
  // Only Download is yellow in this panel. On its toned ground the others are as light as a row.
  await expect(button(page, 'Done')).toHaveCSS('background-color', await colour('row'))
})

for (const theme of ['light', 'dark'] as const) {
  test(`shows a press, the keyboard, on and off in the ${theme} theme`, async () => {
    await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' })
    await download(page, 'works_00001')
    await expect(await savedTiles(page)).toHaveCount(1)
    await useMenu(page, 'Kites', 'Delete file')

    // Round, and with smaller corners and a layer over its colour while it is pressed.
    const keep = button(page, 'Keep the file')
    await expect(keep).toHaveCSS('border-radius', '20px')
    await expect(keep).toHaveCSS('background-image', 'none')
    await keep.hover()
    await page.mouse.down()
    await expect(keep).toHaveCSS('border-radius', '12px')
    await expect(keep).toHaveCSS('background-image', /^linear-gradient/)
    await page.mouse.move(2, 300)
    await page.mouse.up()
    await expect(keep).toHaveCSS('border-radius', '20px')
    await page.keyboard.press('Escape')

    // The same line for a button, the field and a switch.
    const expectLine = async (part: Locator) => {
      await expect(part).toHaveCSS('outline', `${await colour('ring')} solid 2px`)
      await expect(part).toHaveCSS('outline-offset', '1px')
      const inside = `${await colour('background')} 0px 0px 0px 1px`
      await expect(part).toHaveCSS('box-shadow', inside)
    }
    await linkField(page).focus()
    await expectLine(linkField(page).locator('xpath=..'))
    await page.keyboard.press('Tab')
    await expect(button(page, 'Paste')).toBeFocused()
    await expectLine(button(page, 'Paste'))

    // An icon that is on.
    await openSettings(page, 'App')
    await expect(button(page, 'Settings')).toHaveCSS('background-color', await colour('chosen'))
    const sounds = page.getByRole('switch', { name: 'Sounds' })
    await sounds.focus()
    await page.keyboard.press('Shift+Tab')
    await page.keyboard.press('Tab')
    await expectLine(sounds.locator('xpath=..'))
    await expect(sounds).toHaveCSS('outline-style', 'none')

    // What cannot be used looks like nothing else.
    await openSettings(page, 'Lists')
    await page.getByRole('button', { name: /^Videos you saved before/ }).click()
    const off = button(page, 'Forget these videos')
    await expect(off).toBeDisabled()
    const looks = (part: Locator) =>
      part.evaluate((part) => {
        const { color, backgroundColor } = getComputedStyle(part)
        return { color, backgroundColor }
      })
    const { color, backgroundColor } = await looks(off)
    expect(color).toMatch(/0\.38\)$/)
    expect(backgroundColor).toMatch(/0\.1\)$/)
  })
}

test('gives a finger 48 to hit', async () => {
  await download(page, 'works_00001')
  await expect(await savedTiles(page)).toHaveCount(1)
  const more = button(page, 'More: Kites')
  /** Whether a press so far above its upper edge still counts for it. */
  const isHit = (by: number) =>
    more.evaluate((more, by) => {
      const { left, width, top } = more.getBoundingClientRect()
      return document.elementFromPoint(left + width / 2, top - by) === more
    }, by)
  expect(await isHit(3)).toBe(false)
  const session = await page.context().newCDPSession(page)
  await session.send('Emulation.setTouchEmulationEnabled', { enabled: true })
  await expect
    .poll(() => page.evaluate(() => matchMedia('(any-pointer: coarse)').matches))
    .toBe(true)
  expect(await isHit(3)).toBe(true)
  expect(await isHit(5)).toBe(false)
  await more.click()
  expect(await heightOf(menuLine(page, 'Delete file: Kites'))).toBe(48)
  await page.keyboard.press('Escape')
  await openSettings(page, 'App')
  const { width, height } = (await page.getByRole('switch', { name: 'Sounds' }).boundingBox())!
  expect([width, height]).toEqual([52, 48])
})
