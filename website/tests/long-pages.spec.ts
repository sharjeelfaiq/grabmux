import { expect, test, type Page } from '@playwright/test'

/** What helps to find something on a long page: "On this page" (GM-513) and the table of sites (GM-514). */
const IN_DOCS = ['/docs/only-the-sound', '/docs/install-on-windows', '/sites', '/reliability']
const WITHOUT_SIDE = ['/releases', '/privacy']
const SCREENS = { phone: 390, tablet: 768, PC: 1280 }

/** With the side bar, the headings that belong to the page itself. */
const headingsOf = (page: Page) => page.locator('main h2:not(#see-also)')
const lineOf = (page: Page) => page.locator('details.on-this-page')
const sideOf = (page: Page) => page.locator('.toc')

for (const [name, width] of Object.entries(SCREENS)) {
  test(`every long page says what is on it, on a ${name} and without a script`, async ({
    browser,
  }) => {
    const context = await browser.newContext({
      viewport: { width, height: 800 },
      javaScriptEnabled: false,
    })
    const page = await context.newPage()
    for (const address of [...IN_DOCS, ...WITHOUT_SIDE]) {
      await page.goto(address)
      const headings = await headingsOf(page).allInnerTexts()
      const line = lineOf(page)
      const isAtSide = width >= 1200 && IN_DOCS.includes(address)
      if (IN_DOCS.includes(address) && headings.length > 1)
        await expect(sideOf(page), address).toBeVisible({ visible: isAtSide })
      // GitHub also builds the pages with older releases, where some are short.
      if (headings.length < 4) {
        await expect(line, address).toHaveCount(0)
        continue
      }
      await expect(line, address).toBeVisible({ visible: !isAtSide })
      const list = isAtSide ? sideOf(page) : line
      const links = list.getByRole('link')
      if (!isAtSide) {
        await expect(links).toHaveCount(0)
        await line.locator('summary').click()
      }
      await expect(links).toHaveText(headings)

      await links.nth(1).click()
      const heading = headingsOf(page).nth(1)
      await expect(heading).toBeInViewport({ ratio: 0.9 })
      // The page glides there (GM-644).
      await expect
        .poll(async () => (await heading.boundingBox())!.y, `${address} ends at the heading`)
        .toBeLessThan(200)
    }
    await context.close()
  })
}

test('the terms and the licences have no list', async ({ page }) => {
  for (const address of ['/terms', '/licences']) {
    await page.goto(address)
    await expect(page.locator('h1')).toBeVisible()
    await expect(lineOf(page)).toHaveCount(0)
  }
})

for (const colorScheme of ['light', 'dark'] as const) {
  test(`the open heading is marked with enough contrast in ${colorScheme}`, async ({ browser }) => {
    const context = await browser.newContext({
      viewport: { width: 1280, height: 800 },
      colorScheme,
    })
    const page = await context.newPage()
    await page.goto('/reliability')
    const marked = sideOf(page).locator('[aria-current=location]')
    // Also the last ones, which cannot get to the top of the window.
    for (const link of await sideOf(page).getByRole('link').all()) {
      await link.click()
      await expect(link).toHaveAttribute('aria-current', 'location')
      await expect(marked).toHaveCount(1)
    }
    const contrast = await marked.evaluate((link) => {
      const pen = document.createElement('canvas').getContext('2d')!
      const lightnessOf = (color: string) => {
        pen.fillStyle = color
        pen.fillRect(0, 0, 1, 1)
        const [red, green, blue] = [...pen.getImageData(0, 0, 1, 1).data].map((part) => {
          const share = part / 255
          return share <= 0.04045 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4
        })
        return 0.2126 * red! + 0.7152 * green! + 0.0722 * blue!
      }
      const [dark, bright] = [
        getComputedStyle(link).borderLeftColor,
        getComputedStyle(document.body).backgroundColor,
      ]
        .map(lightnessOf)
        .sort((one, other) => one - other)
      return (bright! + 0.05) / (dark! + 0.05)
    })
    expect(contrast).toBeGreaterThanOrEqual(3)
    await context.close()
  })
}

test('the table of sites answers at once, and fits the smallest phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await page.goto('/sites')
  const table = page.getByRole('table', { name: 'What Grabmux saves from each site' })
  await expect(table.getByRole('columnheader')).toHaveText([
    'Site',
    'Video',
    'Sound only',
    'Sign-in',
  ])
  const row = (site: string) =>
    table.getByRole('row').filter({
      has: page.getByRole('link', { name: site, exact: true }),
    })
  await expect(row('YouTube').getByRole('cell')).toHaveText(['Yes', 'Yes', 'Optional'])
  // Older releases know fewer sites.
  if ((await row('SoundCloud').count()) > 0) {
    await expect(row('SoundCloud').getByRole('cell')).toHaveText(['No', 'Yes', 'No'])
    await expect(row('Vimeo').getByRole('cell')).toHaveText(['Yes', 'Yes', 'No'])
  }
  for (const cell of await table.getByRole('cell').allInnerTexts())
    expect(['Yes', 'No', 'Optional']).toContain(cell)

  const { x, width } = (await table.boundingBox())!
  expect(x + width).toBeLessThanOrEqual(320)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)

  // Each name leads to all that works there.
  const names = await table.getByRole('link').allInnerTexts()
  expect(await headingsOf(page).allInnerTexts()).toEqual([...names, 'Your site is not here?'])
  await table.getByRole('link', { name: 'YouTube' }).click()
  await expect(page).toHaveURL('/sites#youtube')
  await expect(page.getByRole('heading', { name: 'YouTube', exact: true })).toBeInViewport()
})

test('the guides for a version are a list', async ({ page }) => {
  await page.goto('/releases')
  // Not every set of releases that GitHub tests has a version with guides.
  for (const words of await page.getByText('Guides for it:', { exact: true }).all()) {
    const links = words.locator('xpath=following-sibling::div[1]').getByRole('listitem')
    expect(await links.count()).toBeGreaterThan(0)
    for (const link of await links.all()) await expect(link.getByRole('link')).toHaveCount(1)
  }
  for (const text of await page.locator('main p').all())
    expect(await text.getByRole('link').count()).toBeLessThanOrEqual(3)
})
