import { expect, test } from '@playwright/test'

// The open page is marked in the footer too (GM-641). About and the legal pages are in no other menu.

for (const address of ['/about', '/privacy', '/terms', '/licences', '/releases', '/sites']) {
  test(`the footer shows that ${address} is open`, async ({ page }) => {
    await page.goto(address)
    const open = page.locator('.foot .lists [aria-current=page]')
    await expect(open).toHaveCount(1)
    await expect(open).toHaveAttribute('href', address)
    const weight = await open.evaluate((link) => getComputedStyle(link).fontWeight)
    const others = await page
      .locator('.foot .lists a:not([aria-current=page])')
      .evaluateAll((links) => links.map((link) => getComputedStyle(link).fontWeight))
    expect(weight).toBe('700')
    expect(new Set(others)).toEqual(new Set(['400']))
  })
}
