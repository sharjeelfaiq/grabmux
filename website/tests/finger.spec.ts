import { expect, test, type Page } from '@playwright/test'

/** The widths of the layout, how large a target is, and how long a line of text (GM-499 to GM-512). */
const WIDTHS = [320, 600, 840, 1200, 1600]
const GUIDE = '/docs/install-on-windows'
const KINDS = [
  '/docs',
  GUIDE,
  '/docs/messages',
  '/help/bot-check',
  '/sites',
  '/reliability',
  '/download',
  '/about',
  '/releases',
  '/privacy',
  '/connect',
  '/not-a-page',
]
const open = async (page: Page, address: string, width: number) => {
  await page.setViewportSize({ width, height: 780 })
  await page.goto(address)
}

for (const hasTouch of [true, false]) {
  test.describe(hasTouch ? 'with a finger' : 'with a mouse', () => {
    test.use({ hasTouch })
    for (const width of WIDTHS) {
      test(`lists, bars and buttons are high enough at ${width}`, async ({ page, browserName }) => {
        await open(page, GUIDE, width)
        // Not every engine takes a touch screen for a coarse pointer in a test.
        const isCoarse = await page.evaluate(() => matchMedia('(pointer: coarse)').matches)
        if (browserName === 'chromium') expect(isCoarse).toBe(hasTouch)
        for (const address of [GUIDE, '/docs', '/docs/messages', '/help/bot-check', '/download']) {
          await page.goto(address)
          const low = await page.evaluate(
            (least) =>
              [
                ...document.querySelectorAll(
                  '.top a, .side button, .side input, .menu li a, .toc a, .links a, .all-guides a, .turn a, main nav a, main button, .on-yellow, footer li a',
                ),
              ]
                .filter((one) => one.checkVisibility())
                .map((one) => [one.textContent, one.getBoundingClientRect().height] as const)
                .filter(([, height]) => height < least - 0.5),
            isCoarse ? 48 : 40,
          )
          expect(low, address).toEqual([])
        }
      })
    }
  })
}

test('nothing scrolls sideways at any width', async ({ page }) => {
  test.slow()
  // Without the scene of the start page, which takes most of the time.
  await page.emulateMedia({ reducedMotion: 'reduce' })
  for (const address of ['/', ...KINDS]) {
    await page.goto(address)
    for (const width of [...WIDTHS, 390, 599, 768, 839, 1024, 1920]) {
      await page.setViewportSize({ width, height: 780 })
      const wide = await page.evaluate(() => document.documentElement.scrollWidth)
      expect(wide, `${address} at ${width}`).toBeLessThanOrEqual(width)
    }
  }
})

for (const width of [390, 768, 1280]) {
  test(`a line has at most 75 letters on average at ${width}`, async ({ page }) => {
    for (const address of KINDS) {
      await open(page, address, width)
      const { letters, text } = await page.evaluate(async () => {
        await document.fonts.ready
        const longest = [...document.querySelectorAll('main p, main li')]
          .filter((one) => one.checkVisibility() && !one.querySelector('p, ul, ol, pre'))
          .reduce((one, other) => (other.textContent.length > one.textContent.length ? other : one))
        // A new line begins where the next letter stands further left.
        const lines = [0]
        let before = -Infinity
        const range = document.createRange()
        const nodes = document.createTreeWalker(longest, NodeFilter.SHOW_TEXT)
        while (nodes.nextNode()) {
          const node = nodes.currentNode as Text
          for (let place = 0; place < node.length; place++) {
            range.setStart(node, place)
            range.setEnd(node, place + 1)
            const { left, width: room } = range.getBoundingClientRect()
            if (room === 0) continue
            if (left < before) lines.push(0)
            before = left
            lines[lines.length - 1]!++
          }
        }
        // The last line is seldom full.
        const full = lines.length > 1 ? lines.slice(0, -1) : lines
        const sum = full.reduce((all, one) => all + one, 0)
        return { letters: sum / full.length, text: longest.textContent }
      })
      expect(letters, `${address}: ${text}`).toBeLessThanOrEqual(75)
    }
  })

  test(`a heading that an address names is below the bar at ${width}`, async ({ page }) => {
    await open(page, GUIDE, width)
    const ids = await page.locator('article h2[id]').evaluateAll((all) => all.map(({ id }) => id))
    expect(ids.length).toBeGreaterThan(2)
    for (const id of ids.slice(0, 3)) {
      await page.goto('/docs')
      await page.goto(`${GUIDE}#${id}`)
      const heading = page.locator(`#${id}`)
      await expect(heading).toBeInViewport({ ratio: 1 })
      const room = await heading.evaluate((one) => {
        const side = document.querySelector('.side')!.getBoundingClientRect()
        const isBar = side.width > innerWidth / 2
        return one.getBoundingClientRect().top - (isBar ? side.bottom : 0)
      })
      expect(room, id).toBeGreaterThanOrEqual(16)
    }
  })
}

test('the steps of all numbered lists have the same distance', async ({ page }) => {
  for (const address of [
    '/download',
    GUIDE,
    '/docs',
    '/help/bot-check',
    '/docs/report-a-problem',
  ]) {
    await page.goto(address)
    const gaps = await page.locator('main ol:not(nav ol) > li + li').evaluateAll((all) =>
      all.map((one) => {
        const above = one.previousElementSibling!.getBoundingClientRect()
        return Math.round(one.getBoundingClientRect().top - above.bottom)
      }),
    )
    expect(gaps.length, address).toBeGreaterThan(0)
    expect([...new Set(gaps)], address).toEqual([14])
  }
})

test('the footer has the way to report a security problem', async ({ page }) => {
  for (const address of ['/', '/docs', '/download']) {
    await page.goto(address)
    await expect(
      page.getByRole('contentinfo').getByRole('link', { name: 'Report a security problem' }),
    ).toHaveAttribute('href', /^https:\/\/github\.com\/.+\/security/)
  }
})

test.describe('the menu of the guides', () => {
  for (const [width, wide] of [
    [390, 390],
    [599, 599],
    [600, 360],
    [839, 360],
  ] as const) {
    test(`keeps its search and Close in view at ${width}`, async ({ page }) => {
      await open(page, GUIDE, width)
      const menu = page.locator('#all-guides')
      const close = menu.getByRole('button', { name: 'Close' })
      const isInView = async () => {
        await expect(close).toBeInViewport({ ratio: 1 })
        await expect(page.getByLabel('Find a guide')).toBeInViewport({ ratio: 1 })
      }
      await page.locator('.unfold').click()
      await isInView()
      await expect.poll(async () => (await menu.boundingBox())?.width).toBe(wide)
      await expect.poll(async () => (await menu.boundingBox())?.x).toBe(0)
      await menu.evaluate((one) => one.scrollTo(0, one.scrollHeight))
      await isInView()
      await close.click()
      await expect(menu).toBeHidden()
      await page.locator('.unfold').click()
      await expect(menu).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(menu).toBeHidden()
    })
  }

  test('is closed by a press beside it, which does nothing else', async ({ page }) => {
    await open(page, GUIDE, 768)
    const menu = page.locator('#all-guides')
    const link = page
      .getByRole('navigation', { name: 'Main' })
      .getByRole('link', { name: 'Download' })
    const { x, y } = (await link.boundingBox())!
    expect(x).toBeGreaterThan(360)
    await page.locator('.unfold').click()
    await expect(menu).toBeVisible()
    await page.mouse.click(x + 10, y + 10)
    await expect(menu).toBeHidden()
    await expect(page).toHaveURL(GUIDE)
    await link.click()
    await expect(page).toHaveURL('/download')
  })

  test('stands at the side from 840 on', async ({ page }) => {
    await open(page, GUIDE, 840)
    await expect(page.locator('.unfold')).toBeHidden()
    await expect(page.getByLabel('Find a guide')).toBeVisible()
    const side = (await page.locator('.side').boundingBox())!
    const text = (await page.locator('article').boundingBox())!
    expect(text.x).toBeGreaterThan(side.x + side.width)
    expect(text.width).toBeGreaterThan(440)
  })

  for (const width of [390, 768]) {
    test(`is a search on the first page of the docs at ${width}`, async ({ browser }) => {
      for (const javaScriptEnabled of [true, false]) {
        const context = await browser.newContext({ javaScriptEnabled })
        const page = await context.newPage()
        await open(page, '/docs', width)
        const line = page.getByRole('button', { name: 'Find a guide' })
        await expect(line).toBeInViewport()
        await line.click()
        await expect(page.locator('#all-guides')).toBeVisible()
        const field = page.getByLabel('Find a guide')
        if (javaScriptEnabled) {
          await expect(field).toBeFocused()
          await field.fill('smartscreen')
          await field.press('Enter')
          await expect(page).toHaveURL(GUIDE)
        } else await expect(field).toBeHidden()
        await context.close()
      }
    })
  }
})
