import { expect, test, type Locator, type Page } from '@playwright/test'

/** The start page and what every page has at its end, see also pages.spec.ts. */
const SIZES = { 'a PC': { width: 1280, height: 800 }, 'a phone': { width: 390, height: 780 } }
const THEMES = ['light', 'dark'] as const

/** How strong the outline of the keyboard is against the ground around the element. */
const outlineOf = (one: Locator) =>
  one.evaluate((element) => {
    const pen = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!
    const read = (colour: string) => {
      pen.clearRect(0, 0, 1, 1)
      pen.fillStyle = colour
      pen.fillRect(0, 0, 1, 1)
      return [...pen.getImageData(0, 0, 1, 1).data]
    }
    const light = (colour: string) => {
      const [r = 0, g = 0, b = 0] = read(colour)
        .map((part) => part / 255)
        .map((part) => (part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4))
      return 0.2126 * r + 0.7152 * g + 0.0722 * b
    }
    let ground = element.parentElement
    while (ground && read(getComputedStyle(ground).backgroundColor)[3] !== 255)
      ground = ground.parentElement
    const { outlineColor, outlineWidth } = getComputedStyle(element)
    const [low = 0, high = 0] = [
      light(outlineColor),
      light(getComputedStyle(ground ?? document.body).backgroundColor),
    ].sort((a, b) => a - b)
    return { width: outlineWidth, contrast: (high + 0.05) / (low + 0.05) }
  })

const boxOf = async (one: Locator) => (await one.boundingBox())!

test.describe('the first picture', () => {
  for (const [device, viewport] of Object.entries(SIZES)) {
    for (const colorScheme of THEMES) {
      test(`stands in the place of the scene until it is drawn, on ${device}, ${colorScheme}`, async ({
        page,
        browserName,
      }) => {
        test.slow()
        await page.setViewportSize(viewport)
        await page.emulateMedia({ colorScheme })
        // As on a slow line: the scene does not come before the test lets it.
        let letCome = () => {}
        const mayCome = new Promise<void>((resolve) => (letCome = resolve))
        await page.route('**/scene.js', async (route) => {
          await mayCome
          await route.continue()
        })
        await page.goto('/')
        const picture = page.locator('.first .still img')
        await expect(picture).toBeVisible()
        await expect(picture).toHaveAttribute('fetchpriority', 'high')
        expect(await picture.getAttribute('loading')).toBeNull()
        const address = await picture.evaluate((one: HTMLImageElement) => one.currentSrc)
        expect(address).toContain(`still-0-${colorScheme === 'dark' ? 'd' : 'l'}.webp`)
        // It is where the scene will be: right of the words on a PC, and below them on a phone.
        const words = await boxOf(page.locator('.first .copy'))
        const [x, y] =
          device === 'a PC'
            ? [viewport.width * 0.75, viewport.height * 0.5]
            : [viewport.width * 0.5, words.y + words.height + 60]
        const inPlace = await boxOf(picture)
        expect(inPlace.x).toBeLessThan(x)
        expect(inPlace.x + inPlace.width).toBeGreaterThan(x)
        expect(inPlace.y).toBeLessThan(y)
        expect(inPlace.y + inPlace.height).toBeGreaterThan(y)
        // Nothing covers the words.
        for (const name of ['h1', '.lead', '.main-button >> nth=0', '.main-button >> nth=1']) {
          const isFree = await page.locator(`.first ${name}`).evaluate((one) => {
            const { left, top, width, height } = one.getBoundingClientRect()
            const found = document.elementFromPoint(left + width / 2, top + height / 2)
            return found?.closest('.copy') !== null && found?.closest('.still') === null
          })
          expect(isFree, name).toBe(true)
        }
        letCome()
        if (browserName !== 'chromium') return
        // The others have no WebGL on GitHub.
        await expect(page.locator('#story canvas')).toHaveAttribute('data-ready', '', {
          timeout: 40_000,
        })
        await expect(picture).toBeHidden()
        const after = await boxOf(page.locator('.first .copy'))
        expect(after.y).toBeCloseTo(words.y, 0)
      })
    }
  }
})

test('the keyboard can skip the story', async ({ page, browserName }) => {
  test.skip(browserName === 'webkit', 'Safari reaches links with Tab only when the user says so')
  await page.goto('/')
  const skip = page.getByRole('link', { name: 'Skip the story' })
  await skip.focus()
  await page.keyboard.press('Shift+Tab')
  await page.keyboard.press('Tab')
  await expect(skip).toBeFocused()
  await expect(skip).toHaveCSS('clip-path', 'none')
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/#three-steps$/)
  await expect(
    page.getByRole('heading', { name: 'In the app, it takes three steps' }),
  ).toBeInViewport()
  await page.keyboard.press('Tab')
  await expect(page.getByRole('radio', { name: 'PC', exact: true })).toBeFocused()
})

test('the outline for the keyboard is clear on every ground', async ({ page }) => {
  for (const colorScheme of THEMES) {
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    for (const [address, places] of [
      ['/', ['.first .main-button', '.asks summary', '.without a', '.end .on-yellow', '.foot a']],
      ['/download', ['.top .todownload', '.offers .on-yellow', '.offers .small a']],
    ] as const) {
      await page.goto(address)
      // After a key, the browser shows the outline for a focus from a script too.
      await page.keyboard.press('Tab')
      for (const place of places) {
        const one = page.locator(place).first()
        // The dark band comes with the next version for Windows.
        if (place === '.without a' && (await one.count()) === 0) continue
        await one.focus()
        const { width, contrast } = await outlineOf(one)
        expect(width, `${place}, ${colorScheme}`).toBe('3px')
        expect(contrast, `${place}, ${colorScheme}`).toBeGreaterThanOrEqual(4.5)
      }
    }
  }
})

test('the three steps speak of the chosen device', async ({ browser }) => {
  for (const javaScriptEnabled of [true, false]) {
    const context = await browser.newContext({
      javaScriptEnabled,
      viewport: SIZES['a PC'],
      reducedMotion: 'reduce',
    })
    const page = await context.newPage()
    await page.goto('/')
    const steps = page.getByRole('group', { name: 'Show the step' })
    for (const [app, first, last] of [
      ['Phone', 'Tap Share where you watch', 'the folder Grabmux in your Downloads'],
      ['PC', 'Copy the link of a video', 'goes to your Downloads folder'],
    ] as const) {
      await page.getByRole('radio', { name: app, exact: true }).check()
      await steps.getByRole('radio', { name: 'Paste the link' }).check()
      await expect(steps.getByText(first)).toBeVisible()
      await expect(steps.getByText('Tap Share')).toBeVisible({ visible: app === 'Phone' })
      await steps.getByRole('radio', { name: 'Press Download' }).check()
      await expect(steps.getByText(last)).toBeVisible()
      await expect(steps.getByText('turn the screen off')).toBeVisible({ visible: app === 'Phone' })
    }
    await context.close()
  }
})

test('a wrong link is marked on the field, and its answer takes the place of the help', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  const field = page.getByLabel('Paste a video link')
  const help = page.locator('#open-hint')
  await expect(field).toHaveAccessibleDescription(/It opens the app/)
  await expect(page.locator('.open .sign')).toBeHidden()
  await field.fill('https://example.com/a')
  await field.press('Enter')
  await expect(page.locator('.open .sign')).toBeVisible()
  await expect(help).toBeHidden()
  await expect(field).toHaveAccessibleDescription(/^This link is from another site/)
  await expect(page.locator('.open .row')).toHaveCSS('border-color', 'rgb(163, 38, 27)')
})

test('the footer has each link once, in three lists', async ({ page }) => {
  await page.goto('/terms')
  const footer = page.getByRole('contentinfo')
  const lists = {
    Grabmux: ['About', 'Release notes', 'Sites', 'Test results', 'Source code on GitHub'],
    Help: ['Docs', 'Report a security problem'],
    Legal: ['Privacy', 'Terms', 'Licences'],
  }
  for (const [title, names] of Object.entries(lists))
    for (const name of names)
      await expect(
        footer.getByRole('list', { name: title }).getByRole('link', { name, exact: true }),
      ).toHaveCount(1)
  const links = footer.getByRole('listitem').getByRole('link')
  const addresses = await links.evaluateAll((all) => all.map((one) => one.getAttribute('href')))
  expect(new Set(addresses).size).toBe(addresses.length)
  expect(addresses.join()).toContain('/issues/new?template=feedback.yml')
  for (const link of await links.all())
    expect((await boxOf(link)).height).toBeGreaterThanOrEqual(40)
})

test('no page is shorter than the window', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 1600 })
  for (const address of ['/connect', '/not-a-page', '/docs/find-your-files']) {
    await page.goto(address)
    const { y, height } = await boxOf(page.getByRole('contentinfo'))
    expect(y + height, address).toBeGreaterThanOrEqual(1599)
  }
})

test('the last pages lead on', async ({ page }) => {
  await page.goto('/not-a-page')
  const main = page.getByRole('main')
  await expect(main.getByRole('link', { name: 'Look in the docs' })).toHaveAttribute(
    'href',
    '/docs',
  )
  await expect(main.getByRole('link', { name: 'Go to the start page' })).toHaveAttribute(
    'href',
    '/',
  )
  await page.goto('/connect')
  const hasMouse = await page.evaluate(
    () => matchMedia('(hover: hover) and (pointer: fine)').matches,
  )
  await expect(page.getByText('This page belongs on your phone')).toBeVisible({
    visible: hasMouse,
  })
})

test('the buttons of the download page fit in one line on the smallest phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await page.goto('/download')
  for (const button of await page.locator('.offers .on-yellow').all())
    expect((await boxOf(button)).height).toBeLessThan(60)
})

test.describe('with a contrast theme', () => {
  test.skip(({ browserName }) => browserName !== 'chromium', 'Only Chromium can imitate one')
  const hasEdge = async (page: Page, place: string) => {
    const one = page.locator(place).filter({ visible: true }).first()
    await expect(one, place).toHaveCSS('border-top-style', 'solid')
    await expect(one, place).not.toHaveCSS('border-top-width', '0px')
  }
  for (const colorScheme of THEMES) {
    test(`what can be used has an edge, and what is chosen a colour, ${colorScheme}`, async ({
      page,
    }) => {
      await page.emulateMedia({ forcedColors: 'active', colorScheme, reducedMotion: 'reduce' })
      const chosen = async (place: string) => {
        const colour = await page.evaluate(() => {
          const one = document.body.appendChild(document.createElement('i'))
          one.style.setProperty('background-color', 'Highlight')
          const { backgroundColor } = getComputedStyle(one)
          one.remove()
          return backgroundColor
        })
        await expect(page.locator(place).first(), place).toHaveCSS('background-color', colour)
      }
      for (const [address, edges, marked] of [
        ['/', ['.main-button', '.open .row', '.switch'], '.switch label:has(:checked)'],
        ['/docs/install-on-windows', ['.code', '.turn a'], '.menu a[aria-current]'],
        ['/download', ['.offers', '.offers .on-yellow', '.tip'], '.top a.todownload'],
      ] as const) {
        await page.goto(address)
        for (const place of edges) await hasEdge(page, place)
        await chosen(marked)
      }
    })
  }

  test('more contrast makes grey words dark', async ({ page }) => {
    const looks = () =>
      page.locator('.first .lead').evaluate((one) => ({
        grey: getComputedStyle(one).color,
        text: getComputedStyle(document.body).color,
      }))
    await page.goto('/')
    const before = await looks()
    expect(before.grey).not.toBe(before.text)
    await page.emulateMedia({ contrast: 'more' })
    const after = await looks()
    expect(after.grey).toBe(before.text)
  })
})
