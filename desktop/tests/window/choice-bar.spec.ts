import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { fakeEngine } from './fake-engine'
import { launchApp, newProfile } from './launch'
import { button, download, menuLine, openPart, saveTo } from './screen'

// The bar for several chosen videos, in wide and in narrow windows.
let app: ElectronApplication
let page: Page

test.beforeEach(async () => {
  const videos = { works_00001: { title: 'Kites' }, works_00002: { title: 'Boats' } }
  app = await launchApp(newProfile(), [], fakeEngine(join(newProfile(), 'engine'), videos))
  page = await app.firstWindow()
  await saveTo(app, page, newProfile())
  for (const id of ['works_00001', 'works_00002']) {
    await download(page, id)
    await expect(page.getByText('Saved and checked')).toBeVisible()
    await button(page, 'Close').click()
  }
  await openPart(page, 'Saved')
})
test.afterEach(() => app.close())

const bar = () => page.getByRole('group', { name: 'Chosen videos' })
const names = () =>
  bar()
    .getByRole('button')
    .evaluateAll((all) =>
      all.flatMap((one) =>
        one.checkVisibility() ? (one.getAttribute('aria-label') ?? one.textContent) : [],
      ),
    )
const wide = (width: number) =>
  app.evaluate(
    ({ BrowserWindow }, width) => BrowserWindow.getAllWindows()[0]!.setContentSize(width, 700),
    width,
  )

const FIRST = ['Cancel', 'Choose all', 'Show in folder', 'Send to phone']

for (const { width, shown } of [
  { width: 1280, shown: [...FIRST, 'Collections', 'Remove from list', 'Delete files'] },
  { width: 800, shown: [...FIRST, 'Delete files', 'More: '] },
  { width: 640, shown: ['Cancel', 'Choose all', 'More: '] },
]) {
  test(`has one line and every action in a window of ${width}`, async () => {
    await wide(width)
    await button(page, 'Watch: Kites').click({ modifiers: ['Control'] })
    await expect(bar()).toContainText(/^1 chosen, \d/)
    await expect
      .poll(async () => (await names()).map((name) => name!.replace(/^(More: ).*/, '$1')))
      .toEqual(shown)
    const { height } = (await bar().boundingBox())!
    expect(height).toBeLessThan(66)
    const isCut = await bar().evaluate((box) => box.scrollWidth > box.clientWidth)
    expect(isCut).toBe(false)
    if (width === 1280) return
    // What is not in the bar is in its menu.
    await bar()
      .getByRole('button', { name: /^More: / })
      .click()
    for (const name of ['Collections', 'Remove from list', 'Delete files', 'Choose all'])
      await expect(menuLine(page, name)).toBeVisible()
  })
}

for (const colorScheme of ['light', 'dark'] as const) {
  test(`frames what is chosen, and warns before deleting, in the ${colorScheme} theme`, async () => {
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await wide(1280)
    await expect(button(page, 'Watch: Boats').locator('svg')).toHaveCount(1)
    await button(page, 'Watch: Kites').click({ modifiers: ['Control'] })
    const isLight = colorScheme === 'light'
    // Two lines beside each other, one dark and one bright, are seen on every picture.
    const frame = page.locator('[data-choice][aria-checked=true] > .border-mark')
    await expect(frame).toHaveCSS('border-top-width', '4px')
    await expect(frame).toHaveCSS(
      'border-top-color',
      isLight ? 'rgb(18, 21, 18)' : 'rgb(255, 198, 41)',
    )
    await expect(frame).toHaveCSS(
      'box-shadow',
      new RegExp(isLight ? '255, 255, 255' : '14, 16, 15'),
    )
    // The bar has the opposite colours of the page, and so has its red.
    const red = isLight ? 'rgb(255, 157, 144)' : 'rgb(163, 38, 27)'
    await expect(bar().getByRole('button', { name: 'Delete files' })).toHaveCSS('color', red)
  })
}
