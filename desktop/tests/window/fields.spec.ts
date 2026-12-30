import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Locator, type Page } from '@playwright/test'
import { linkOf } from './fake-details'
import { fakeEngine } from './fake-engine'
import { launchApp, newProfile } from './launch'
import { pasteLink } from './paste'
import { openOption, openSettings, panel, saveTo, showOptions } from './screen'

// Switches, ticks and fields: how large they are, what each state looks like, and where a mistake stands.
let app: ElectronApplication
let page: Page

test.beforeEach(async () => {
  const videos = { works_00001: { title: 'Kites' } }
  app = await launchApp(newProfile(), [], fakeEngine(join(newProfile(), 'engine'), videos))
  page = await app.firstWindow()
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' })
  await saveTo(app, page, newProfile())
})
test.afterEach(() => app.close())

const NOTHING = 'rgba(0, 0, 0, 0)'
const drawn = async (part: Locator) => {
  const { x, y, width, height } = (await part.boundingBox())!
  return { x, y, width: Math.round(width), height: Math.round(height) }
}

test('tells a switch that is on by the size of its knob too', async () => {
  await openSettings(page, 'App')
  const sounds = page.getByRole('switch', { name: 'Sounds' })
  const track = sounds.locator('xpath=..')
  const knob = sounds.locator('xpath=following-sibling::span')
  const knobWidth = async () => (await drawn(knob)).width
  /** How far the middle of the knob is from the left end. */
  const place = async () => {
    const [around, inside] = [await drawn(track), await drawn(knob)]
    return Math.round(inside.x - around.x + inside.width / 2)
  }
  expect(await drawn(track)).toMatchObject({ width: 52, height: 32 })
  await expect(sounds).toBeChecked()
  await sounds.click()
  await expect(sounds).not.toBeChecked()
  await page.mouse.move(2, 600)
  await expect(track).toHaveCSS('background-color', NOTHING)
  await expect(track).toHaveCSS('border-top-width', '2px')
  // Without motion, it is at its place at once.
  await expect.poll(knobWidth).toBe(16)
  await expect.poll(place).toBe(16)
  await track.hover()
  await page.mouse.down()
  await expect.poll(knobWidth).toBe(28)
  await page.mouse.up()
  await expect(sounds).toBeChecked()
  await expect.poll(knobWidth).toBe(24)
  await expect.poll(place).toBe(36)
  await expect(track).not.toHaveCSS('background-color', NOTHING)
  // With motion, the knob takes the time of a press.
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await expect(knob).toHaveCSS('transition-duration', '0.35s, 0.35s, 0.167s')
})

test('has marks of 20, with a round ground of 40 while they are pointed at', async () => {
  await pasteLink(page, linkOf('works_00001'))
  const around = (mark: Locator) =>
    mark.evaluate((mark) => {
      const { width, height, backgroundColor } = getComputedStyle(mark, '::before')
      return [width, height, backgroundColor]
    })
  const expectMark = async (control: Locator) => {
    // The control lies over its mark, and the round ground around both.
    const row = control.locator('xpath=ancestor::label')
    const ground = row.locator('xpath=./span[1]')
    await page.mouse.move(2, 300)
    expect(await drawn(control)).toMatchObject({ width: 20, height: 20 })
    await expect.poll(() => around(ground)).toEqual(['40px', '40px', NOTHING])
    const colour = async () => (await around(ground))[2]
    await row.hover()
    await expect.poll(colour).toMatch(/0\.08\)$/)
    await page.mouse.down()
    await expect.poll(colour).toMatch(/0\.12\)$/)
    await page.mouse.up()
  }
  await expectMark(
    panel(page).getByRole('radiogroup', { name: 'Resolution' }).getByRole('radio').nth(1),
  )
  await showOptions(page)
  await openOption(page, 'Extra files')
  await expectMark(panel(page).getByRole('checkbox').first())
})

/** What a screen reader says with the field, and that it stands right below it with a red line around the field. */
async function expectMistake(field: Locator, words: string | RegExp) {
  await expect(field).toHaveAccessibleDescription(words)
  await expect(field).toHaveAttribute('aria-invalid', 'true')
  await expect(field).toHaveCSS('border-top-color', 'rgb(163, 38, 27)')
  const mistake = page.locator(`[id="${await field.getAttribute('aria-describedby')}"]`)
  await expect(mistake).toHaveRole('alert')
  const [above, below] = [await drawn(field), await drawn(mistake)]
  expect(below.y - above.y - above.height).toBeLessThan(10)
  expect(below.x).toBe(above.x)
}
async function expectFine(field: Locator) {
  await expect(field).not.toHaveAttribute('aria-invalid')
  await expect(field).not.toHaveAttribute('aria-describedby')
}

test('says below each field what is wrong with it', async () => {
  await openSettings(page, 'Internet', 'Speed limit', 'Proxy and connection')
  const speed = page.getByRole('textbox', { name: 'Speed limit, in MB per second' })
  await speed.fill('fast')
  await expectMistake(speed, /^Write a number/)
  await expect(speed).toBeFocused()
  await speed.fill('2')
  await expectFine(speed)

  // A list to choose from and a field are as high and as round as each other.
  const kind = page.getByRole('combobox', { name: 'Proxy' })
  for (const one of [speed, kind]) {
    expect((await drawn(one)).height).toBe(40)
    await expect(one).toHaveCSS('border-radius', '12px')
    await expect(one).toHaveCSS('border-top-width', '1px')
  }
  await kind.selectOption('own')
  const address = page.getByRole('textbox', { name: 'Address and port' })
  await address.fill('office')
  await address.press('Enter')
  await expectMistake(address, /^Write the address like/)
  await expectFine(page.getByRole('textbox', { name: 'Name, if it needs one' }))

  await pasteLink(page, linkOf('works_00001'))
  await showOptions(page)
  await openOption(page, 'Only a part')
  const [start, end] = ['Start', 'End'].map((name) =>
    panel(page).getByRole('textbox', { name, exact: true }),
  ) as [Locator, Locator]
  await end.fill('soon')
  await expectMistake(end, /^Write each time like/)
  await expectFine(start)
  await end.fill('0:02')
  await start.fill('0:02')
  await expectMistake(end, 'The end has to come after the start.')
  await start.fill('0:01')
  await expectFine(start)
  await expectFine(end)
})
