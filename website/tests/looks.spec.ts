import path from 'node:path'
import { expect, test } from '@playwright/test'

/**
 * Pictures of the main pages, to look at them on a phone and a PC. It checks nothing, so it runs
 * only when it is asked for: LOOKS=1 npx playwright test looks
 */
const folder = path.join(import.meta.dirname, '../test-results/looks')
const PAGES = {
  docs: '/docs',
  look: '/docs/change-the-look',
  words: '/docs/search-what-is-said',
  problems: '/docs/words-for-problems',
  missing: '/not-a-page',
  guide: '/docs/only-the-sound',
  statuses: '/docs/whatsapp-statuses',
  terminal: '/docs/all-options',
  claude: '/docs/set-up-claude',
  windows: '/docs/install-on-windows',
  messages: '/docs/messages',
  problem: '/help/bot-check',
  sites: '/sites',
  results: '/reliability',
  about: '/about',
  download: '/download',
  releases: '/releases',
  privacy: '/privacy',
}
const SCREENS = {
  pc: { width: 1440, height: 900 },
  tablet: { width: 820, height: 1100 },
  phone: { width: 390, height: 780 },
} as const
const THEMES = ['light', 'dark'] as const

for (const [screen, viewport] of Object.entries(SCREENS)) {
  for (const colorScheme of THEMES) {
    test.describe(`${screen} ${colorScheme}`, () => {
      test.use({ viewport, colorScheme })
      const file = (name: string) => path.join(folder, `${name}-${screen}-${colorScheme}.jpg`)

      for (const [name, address] of Object.entries(PAGES)) {
        test(name, async ({ page }) => {
          await page.goto(address)
          await page.screenshot({ path: file(name), type: 'jpeg', quality: 70, fullPage: true })
        })
      }

      test('the scene of the start page', async ({ page }) => {
        test.setTimeout(240_000)
        await page.goto('/')
        await expect(page.locator('#story canvas')).toHaveAttribute('data-ready', '', {
          timeout: 120_000,
        })
        const length = await page.evaluate(
          () => document.querySelector('#story')!.getBoundingClientRect().height - innerHeight,
        )
        for (const place of [0, 1, 2, 3, 4, 5]) {
          await page.evaluate((top) => scrollTo(0, top), (length * place) / 5)
          await page.waitForTimeout(4000)
          await page.screenshot({ path: file(`start-${place}`), type: 'jpeg', quality: 70 })
        }
      })

      test('the start page before its scene is there', async ({ page }) => {
        await page.route('**/scene.js', () => undefined)
        await page.goto('/')
        await page.waitForTimeout(2500)
        await page.screenshot({ path: file('start-still'), type: 'jpeg', quality: 70 })
      })

      test('a contrast theme', async ({ page }) => {
        await page.emulateMedia({ forcedColors: 'active', reducedMotion: 'reduce' })
        for (const [name, address] of [
          ['contrast-start', '/'],
          ['contrast-docs', '/docs/only-the-sound'],
        ] as const) {
          await page.goto(address)
          await page.screenshot({ path: file(name), type: 'jpeg', quality: 70, fullPage: true })
        }
      })

      test('the start page without motion', async ({ page }) => {
        await page.emulateMedia({ reducedMotion: 'reduce' })
        await page.goto('/')
        await page.evaluate(async () => {
          for (const picture of document.images) picture.loading = 'eager'
          await Promise.all([...document.images].map((one) => one.decode().catch(() => null)))
        })
        await page.screenshot({
          path: file('start-all'),
          type: 'jpeg',
          quality: 70,
          fullPage: true,
        })
        for (const step of [2, 3]) {
          await page.locator(`#step-${step}`).check()
          await page.waitForTimeout(500)
          await page.locator('.how').screenshot({
            path: file(`step-${step}`),
            type: 'jpeg',
            quality: 70,
          })
        }
      })

      test('the side bar', async ({ page }) => {
        await page.goto('/docs/only-the-sound')
        if (screen !== 'pc') await page.locator('.unfold').click()
        await page.getByLabel('Find a guide').fill('whatsapp')
        await page.screenshot({ path: file('side'), type: 'jpeg', quality: 70 })
      })
    })
  }
}
