import { expect, test } from '@playwright/test'
import { launchApp } from './launch'

test('opens a safe Grabmux window', async () => {
  const app = await launchApp()
  try {
    const page = await app.firstWindow()
    await expect(page).toHaveTitle('Grabmux')
    await expect(page.getByRole('heading', { name: 'Grabmux' })).toBeVisible()

    // The page has no Node.js, cannot connect out and cannot leave the app.
    expect(await page.evaluate(() => typeof (globalThis as { require?: unknown }).require)).toBe(
      'undefined',
    )
    const blockedBy = await page.evaluate(
      () =>
        new Promise<string>((resolve) => {
          document.addEventListener('securitypolicyviolation', (event) =>
            resolve(event.violatedDirective),
          )
          fetch('https://example.invalid/').catch(() => undefined)
        }),
    )
    expect(blockedBy).toBe('connect-src')

    const address = page.url()
    await page.evaluate(() => {
      window.open('https://example.invalid/')
      location.href = 'https://example.invalid/'
    })
    await page.waitForTimeout(300)
    expect(page.url()).toBe(address)
    expect(app.windows()).toHaveLength(1)
  } finally {
    await app.close()
  }
})
