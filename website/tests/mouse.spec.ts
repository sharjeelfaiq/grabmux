import { expect, test } from '@playwright/test'

// What can be pressed answers a mouse with a colour or a line, and nothing moves (GM-640).

const PAGES = [
  '/',
  '/download',
  '/docs',
  '/docs/save-from-a-terminal',
  '/sites',
  '/privacy',
  '/404',
]
const PRESSED = 'a, button, summary, label:has(input), .row:has(input), .find input'

for (const width of [390, 1280]) {
  test.describe(`${width} wide`, () => {
    test.use({ viewport: { width, height: 900 } })
    for (const address of PAGES) {
      test(`everything on ${address} answers the mouse`, async ({ page, isMobile }) => {
        test.skip(isMobile)
        await page.emulateMedia({ reducedMotion: 'reduce' })
        await page.goto(address)
        // One of each kind. What is open or chosen already stays as it is.
        const kinds = await page.locator(PRESSED).evaluateAll((all) => {
          const seen = new Set<string>()
          return all.flatMap((one, place) => {
            const { width, height } = one.getBoundingClientRect()
            const isOpen = one.ariaCurrent !== null || one.querySelector(':checked') !== null
            const kind = [one, one.parentElement!]
              .map((it) => `${it.tagName}.${it.className}`)
              .join()
            if (
              isOpen ||
              width < 2 ||
              height < 2 ||
              !one.checkVisibility({ visibilityProperty: true })
            )
              return []
            if (seen.has(kind) || one.matches('.skip-story, [href="#content"]')) return []
            seen.add(kind)
            return [place]
          })
        })
        expect(kinds.length).toBeGreaterThan(3)
        for (const place of kinds) {
          const one = page.locator(PRESSED).nth(place)
          const look = () =>
            one.evaluate((element) => {
              const { width, height } = element.getBoundingClientRect()
              const colours = [element, ...element.querySelectorAll('*')].map((it) => {
                const style = getComputedStyle(it)
                const after = getComputedStyle(it, '::after')
                return [
                  ...[style.color, style.backgroundColor, style.borderColor, after.borderColor],
                  ...[style.textDecorationLine, style.textDecorationThickness],
                ].join()
              })
              return { colours: colours.join('|'), size: [width, height] }
            })
          await page.mouse.move(0, 0)
          const before = await look()
          await one.hover()
          const name = await one.evaluate((element) => element.outerHTML.slice(0, 120))
          await expect.poll(async () => (await look()).colours, name).not.toBe(before.colours)
          const { size } = await look()
          // Firefox counts places in such small parts that they differ by 0.00002 pixels.
          for (const [side, length] of before.size.entries())
            expect(Math.abs(size[side]! - length), name).toBeLessThan(0.1)
        }
      })
    }
  })
}
