import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Locator, type Page } from '@playwright/test'
import { linkOf } from './fake-details'
import { fakeEngine } from './fake-engine'
import { launchApp, newProfile } from './launch'
import { pasteLink } from './paste'
import {
  addToQueue,
  button,
  download,
  openOption,
  openPart,
  openSettings,
  panel,
  partButton,
  queueRows,
  saveTo,
  savedTiles,
  showOptions,
} from './screen'

// The contrast themes of Windows, as Chromium imitates them. Without contrast.css nothing in here shows.
const videos = {
  works_00001: { title: 'Kites' },
  works_00002: { title: 'Boats' },
  subtitled01: { title: 'Trains', subtitles: { en: 'Hello' } },
}
let app: ElectronApplication
let page: Page

test.beforeEach(async () => {
  app = await launchApp(newProfile(), [], fakeEngine(join(newProfile(), 'engine'), videos))
  page = await app.firstWindow()
  await saveTo(app, page, newProfile())
})
test.afterEach(() => app.close())

/** One of the colours of Windows, as the page says colours. */
const system = (name: string) =>
  page.evaluate((name) => {
    const probe = document.body.appendChild(document.createElement('i'))
    probe.style.backgroundColor = name
    const { backgroundColor } = getComputedStyle(probe)
    probe.remove()
    return backgroundColor
  }, name)

/** What is really drawn so many pixels from the left. The knob of a line has no style that can be asked for. */
async function colourAt(part: Locator, left: number) {
  const picture = `data:image/png;base64,${(await part.screenshot()).toString('base64')}`
  const { width } = (await part.boundingBox())!
  return page.evaluate(
    async ([picture, share]) => {
      const image = new Image()
      image.src = picture
      await image.decode()
      const canvas = new OffscreenCanvas(image.width, image.height).getContext('2d')!
      canvas.drawImage(image, 0, 0)
      const [x, y] = [Math.floor(image.width * share), image.height >> 1]
      return `rgb(${[...canvas.getImageData(x, y, 1, 1).data].slice(0, 3).join(', ')})`
    },
    [picture, left / width] as const,
  )
}

async function expectChosen(...parts: Locator[]) {
  const [ground, words] = [await system('Highlight'), await system('HighlightText')]
  for (const part of parts) {
    await expect(part, String(part)).toHaveCSS('background-color', ground)
    await expect(part, String(part)).toHaveCSS('color', words)
  }
}

/** The names of the buttons in view that nobody would take for one. */
const withoutEdge = () =>
  page.evaluate(() => {
    const top = document.querySelector('dialog[open]') ?? document.body
    return [...top.querySelectorAll('button')]
      .filter((button) => button.checkVisibility({ visibilityProperty: true }))
      .filter((button) => {
        const { outlineStyle, borderTopStyle, borderTopWidth } = getComputedStyle(button)
        const isDrawn =
          outlineStyle !== 'none' || (borderTopStyle !== 'none' && borderTopWidth !== '0px')
        const isUnderlined = [button, ...button.querySelectorAll('*')].some((part) =>
          getComputedStyle(part).textDecorationLine.includes('underline'),
        )
        // A menu has an edge around its lines, and a picture is seen without one.
        const isInMenu = button.closest('[role=menu]') !== null
        return !isDrawn && !isUnderlined && !isInMenu && !button.querySelector('img')
      })
      .map((button) => button.getAttribute('aria-label') ?? button.textContent)
  })
const expectEdges = async () => expect(await withoutEdge()).toEqual([])
/** Around what lies above the page. */
const expectFramed = (part: Locator) => expect(part).not.toHaveCSS('border-top-width', '0px')

for (const theme of ['light', 'dark'] as const) {
  test(`shows what is chosen, on and pressable in a ${theme} contrast theme`, async () => {
    test.slow()
    await download(page, 'works_00001')
    await openPart(page, 'Downloading')
    await expect(page.getByText('Saved and checked')).toBeVisible()
    await page.emulateMedia({ forcedColors: 'active', colorScheme: theme, reducedMotion: 'reduce' })
    await expectEdges()

    // Saved, with a menu, a question and what is chosen there.
    const tiles = await savedTiles(page)
    await expectChosen(partButton(page, 'Saved'), button(page, 'All'))
    await expectEdges()
    await button(page, 'More: Kites').click()
    await expectFramed(page.locator('.menu:popover-open'))
    await page.keyboard.press('Escape')
    await button(page, 'Watch: Kites').click({ modifiers: ['Control'] })
    const frame = tiles.first().locator('.border-mark')
    await expect(frame).toHaveCSS('border-top-color', await system('Highlight'))
    await expectEdges()
    await page
      .getByRole('group', { name: 'Chosen videos' })
      .getByRole('button', { name: 'Delete files' })
      .click()
    await expectFramed(panel(page))
    await expectEdges()
    await page.keyboard.press('Escape')
    await page.keyboard.press('Escape')

    // A video that plays.
    await button(page, 'Watch: Kites').click()
    await expectEdges()
    await button(page, 'Options').click()
    await expectChosen(page.locator('label', { hasText: /^1x$/ }))
    await page.keyboard.press('Escape')
    await page.keyboard.press('Escape')

    // The panel of a video, with the ends of a part.
    await pasteLink(page, linkOf('subtitled01'))
    await expect(panel(page)).toContainText('Trains')
    await expectFramed(panel(page))
    await expectChosen(page.locator('label', { hasText: /^Video$/ }))
    await expectChosen(page.locator('label', { hasText: /^Best/ }))
    await expectEdges()
    await showOptions(page)
    await expectEdges()
    await openOption(page, 'Only a part')
    const bar = panel(page).locator('.bg-muted > .bg-primary')
    await expect(bar).toHaveCSS('background-color', await system('Highlight'))
    const end = panel(page).getByRole('slider').first()
    expect(await colourAt(end, 6)).toBe(await system('CanvasText'))
    for (let times = 0; times < 4; times++) await page.keyboard.press('Escape')

    // Settings, with a switch on and off.
    await openSettings(page, 'App')
    await expectChosen(button(page, 'Settings'), page.getByRole('main').locator('[aria-current]'))
    await expectEdges()
    const knobOf = (part: Locator) => part.locator('xpath=following-sibling::span')
    const groundOf = (part: Locator) => part.locator('xpath=..')
    const sounds = page.getByRole('switch', { name: 'Sounds' })
    for (const isOn of [false, true]) {
      // The answer of the backend changes it, which can take a moment.
      if ((await sounds.isChecked()) !== isOn) await sounds.click()
      await expect(sounds).toBeChecked({ checked: isOn })
      const [ground, knob] = isOn ? ['Highlight', 'HighlightText'] : ['Canvas', 'CanvasText']
      if (isOn) await expect(groundOf(sounds)).toHaveCSS('background-color', await system(ground!))
      else await expect(groundOf(sounds)).toHaveCSS('background-color', /, 0\)$/)
      await expect(groundOf(sounds)).toHaveCSS('border-top-width', '2px')
      await expect(knobOf(sounds)).toHaveCSS('background-color', await system(knob!))
    }
  })
}

test('shows how far a download is, and a field', async () => {
  await page.emulateMedia({ forcedColors: 'active', colorScheme: 'dark', reducedMotion: 'reduce' })
  await addToQueue(page, 'works_00001', 'works_00002')
  await openPart(page, 'Downloading')
  await expect(queueRows(page)).toHaveCount(2)
  await expectChosen(partButton(page, 'Downloading'))
  await expectEdges()
  const field = page.locator('.bg-muted', { has: page.getByLabel('Video link') }).last()
  await expect(field).not.toHaveCSS('outline-style', 'none')
})
