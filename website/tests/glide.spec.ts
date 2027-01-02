import { expect, test, type Page } from '@playwright/test'

// A link inside a page glides to its heading, and everything else goes there at once (GM-644).

/** Where the page is in each picture that the browser draws after this, until it rests. */
const wayOf = (page: Page, press: () => Promise<void>) =>
  Promise.all([
    page.evaluate(
      () =>
        new Promise<number[]>((done) => {
          const way = [scrollY]
          let rests = 0
          const look = () => {
            if (scrollY === way.at(-1)) rests++
            else rests = 0
            if (scrollY !== way.at(-1)) way.push(scrollY)
            if (way.length > 1 && rests > 20) done(way)
            else requestAnimationFrame(look)
          }
          requestAnimationFrame(look)
        }),
    ),
    press(),
  ]).then(([way]) => way)

const placeOf = (page: Page, id: string) =>
  page.evaluate((name) => document.getElementById(name)!.getBoundingClientRect().top, id)

for (const [name, reducedMotion] of [
  ['glides', 'no-preference'],
  ['is there at once with less motion', 'reduce'],
] as const) {
  test(`a link inside a page ${name}`, async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.emulateMedia({ reducedMotion })
    await page.goto('/reliability')
    const link = page.locator('.toc a').last()
    const id = (await link.getAttribute('href'))!.slice(1)
    const way = await wayOf(page, () => link.click())
    if (reducedMotion === 'reduce') expect(way).toHaveLength(2)
    else expect(way.length).toBeGreaterThan(4)
    expect(await placeOf(page, id)).toBeGreaterThanOrEqual(0)
    await expect(link).toHaveAttribute('aria-current', 'location')
  })
}

test('an address with a heading and the way past the story do not glide', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('/reliability')
  const last = (await page.locator('.toc a').last().getAttribute('href'))!
  await page.goto('/')
  await page.goto(`/reliability${last}`, { waitUntil: 'commit' })
  const behavior = () =>
    page.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior)
  expect(await behavior()).toBe('auto')
  await page.goto('/')
  await page.locator('.skip-story').focus()
  expect(await behavior()).toBe('auto')
})
