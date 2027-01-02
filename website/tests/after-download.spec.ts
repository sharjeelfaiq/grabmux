import { expect, test, type Page } from '@playwright/test'

// After a press on Download, the next steps open below that button (GM-637).

const APPS = [
  {
    name: 'Download for Windows 11',
    row: '#warning',
    file: /\.exe$/,
    says: [/^Check the file/, /“More info”/, /“Run anyway”/],
  },
  {
    name: 'Download for Android',
    row: '#android-install',
    file: /\.apk$/,
    says: [/^Open this page on your phone/, /may install apps/, /“Install”/],
  },
]
const ANDROID = 'Mozilla/5.0 (Linux; Android 16; K) AppleWebKit/537.36 Chrome/143.0.0.0 Mobile'

/** GitHub is not asked. A short file comes in its place. */
async function open(page: Page) {
  await page.route('https://github.com/**', (route) =>
    route.fulfill({
      body: 'a file',
      contentType: 'application/octet-stream',
      headers: { 'Content-Disposition': 'attachment' },
    }),
  )
  await page.goto('/download')
  await page.evaluate(() => document.fonts.ready)
}
const buttonOf = (page: Page, name: string) => page.getByRole('link', { name, exact: true })
const nextOf = (page: Page, name: string) =>
  page
    .locator('.offers section')
    .filter({ has: buttonOf(page, name) })
    .locator('.next-steps')

for (const width of [320, 390, 1280]) {
  for (const { name, row, file, says } of APPS) {
    test(`"${name}" gets the file and opens the next steps, ${width} wide`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 })
      await open(page)
      const button = buttonOf(page, name)
      const next = nextOf(page, name)
      const steps = next.getByRole('listitem')
      await expect(next.getByRole('status')).toHaveText('')
      await expect(next).toHaveJSProperty('offsetHeight', 0)
      await button.scrollIntoViewIfNeeded()
      const place = () =>
        page.evaluate(() => ({
          scrolled: scrollY,
          buttons: [...document.querySelectorAll('.offers .on-yellow')]
            .map((one) => one.getBoundingClientRect())
            .map(({ x, y, width, height }) => [x, y, width, height]),
        }))
      const before = await place()

      const [download] = await Promise.all([page.waitForEvent('download'), button.click()])
      expect(download.url()).toMatch(file)
      await expect(next.getByRole('status')).toHaveText(
        'Your browser is getting the file. The next steps are below.',
      )
      await expect(steps).toHaveText(says)
      // The words of the row further down.
      expect(await steps.allInnerTexts()).toEqual(
        await page.locator(`${row} ol > li`).allInnerTexts(),
      )
      await expect(steps.last()).toBeVisible()
      const height = () => next.evaluate((one) => one.getBoundingClientRect().height)
      const full = () => next.evaluate((one) => one.scrollHeight)
      await expect.poll(async () => (await height()) - (await full())).toBeCloseTo(0, 0)
      const after = await place()
      expect(after.scrolled).toBe(before.scrolled)
      // On a phone, the button for Android stands below the steps for Windows.
      const own = name.endsWith('Android') || width > 767 ? 2 : 1
      expect(after.buttons.slice(0, own)).toEqual(before.buttons.slice(0, own))
      await expect(button).toBeFocused()
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)

      // A second press gets the file again, and the steps stay as they are.
      const opened = await height()
      await Promise.all([page.waitForEvent('download'), button.click()])
      await expect(steps).toHaveCount(3)
      expect(await height()).toBe(opened)
      await expect(page.locator('.next-steps.is-open')).toHaveCount(1)
      await expect(page.getByText('Download only videos you own')).toBeVisible()
    })
  }
}

test('the keyboard opens the steps and stays on the button', async ({ page }) => {
  await open(page)
  for (const { name } of APPS) {
    const button = buttonOf(page, name)
    await button.focus()
    await Promise.all([page.waitForEvent('download'), page.keyboard.press('Enter')])
    await expect(nextOf(page, name).getByRole('listitem')).toHaveCount(3)
    await expect(button).toBeFocused()
  }
})

test('a screen reader hears it once, from a place that was there before', async ({ page }) => {
  await open(page)
  await page.evaluate(() => {
    const said: string[] = []
    for (const one of document.querySelectorAll('.offers [role=status]'))
      new MutationObserver(() => said.push(one.textContent)).observe(one, {
        childList: true,
        characterData: true,
        subtree: true,
      })
    Object.assign(window, { said })
  })
  const button = buttonOf(page, APPS[0]!.name)
  for (let press = 0; press < 3; press++)
    await Promise.all([page.waitForEvent('download'), button.click()])
  expect(await page.evaluate(() => (window as unknown as { said: string[] }).said)).toEqual([
    'Your browser is getting the file. The next steps are below.',
  ])
  // The steps themselves are not read out at once.
  await expect(page.locator('.offers [role=status] li')).toHaveCount(0)
})

for (const [motion, reducedMotion] of [
  ['softly', 'no-preference'],
  ['at once with less motion', 'reduce'],
] as const) {
  test(`the steps open ${motion}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion })
    await open(page)
    const { name } = APPS[0]!
    const [heights] = await Promise.all([
      nextOf(page, name).evaluate(
        (next) =>
          new Promise<number[]>((done) => {
            const all: number[] = []
            const look = () => {
              all.push(next.getBoundingClientRect().height)
              if (all.length < 60) requestAnimationFrame(look)
              else done(all)
            }
            document.addEventListener('click', look)
          }),
      ),
      buttonOf(page, name).click(),
    ])
    expect(heights.at(-1)).toBeGreaterThan(100)
    if (reducedMotion === 'reduce') expect(new Set(heights).size).toBe(1)
    else expect(new Set(heights).size).toBeGreaterThan(3)
  })
}

test('the phone itself is not told to open the page on the phone', async ({ browser }) => {
  const context = await browser.newContext({
    userAgent: ANDROID,
    viewport: { width: 390, height: 780 },
  })
  const page = await context.newPage()
  await open(page)
  const { name } = APPS[1]!
  await Promise.all([page.waitForEvent('download'), buttonOf(page, name).click()])
  await expect(nextOf(page, name).getByRole('listitem')).toHaveText([/^Open the file/, /“Install”/])
  await expect(page.locator('#android-install li')).toHaveCount(3)
  await context.close()
})

test('without the script, the page and the files are as before', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false })
  const page = await context.newPage()
  await open(page)
  await expect(page.locator('.next-steps')).toHaveCount(0)
  for (const { name, file, row } of APPS) {
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      buttonOf(page, name).click(),
    ])
    expect(download.url()).toMatch(file)
    await expect(page.locator(`${row} ol`)).toBeVisible()
  }
  await context.close()
})

test('the script asks nobody, keeps nothing and sets no cookie', async ({ page }) => {
  await open(page)
  const asked: string[] = []
  page.on('request', (request) => asked.push(request.url()))
  for (const { name } of APPS)
    await Promise.all([page.waitForEvent('download'), buttonOf(page, name).click()])
  expect(asked.filter((address) => !/\.(exe|apk)$/.test(address))).toEqual([])
  expect(asked).toHaveLength(2)
  expect(
    await page.evaluate(() => [document.cookie, localStorage.length, sessionStorage.length]),
  ).toEqual(['', 0, 0])
})
