import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { AxeBuilder } from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

/** The finished pages in out/, opened with the headers of vercel.json. Nothing contacts YouTube. */
const out = path.join(import.meta.dirname, '../out')
const files = readdirSync(out, { recursive: true, encoding: 'utf8' })
const pages = files
  .filter((file) => file.endsWith('.html') && !/^(404|_not-found)/.test(file))
  .map((file) => `/${file.replaceAll('\\', '/').replace(/(^index)?\.html$/, '')}`)
type AppFile = { version: string; url: string; sha256: string; name: string }
const { newest, android } = JSON.parse(
  readFileSync(path.join(import.meta.dirname, '../src/generated/releases.json'), 'utf8'),
) as { newest: AppFile; android: AppFile | null }

for (const address of pages) {
  test(`${address} is complete, accessible and loads only its own files`, async ({
    page,
    browserName,
  }) => {
    const problems: string[] = []
    page.on('console', (message) => {
      // Firefox and Safari also write remarks about headers that they do not know.
      if (browserName === 'chromium' || message.type() === 'error') problems.push(message.text())
    })
    page.on('request', (request) => {
      if (!request.url().startsWith('http://localhost:4180/')) problems.push(request.url())
    })
    page.on('response', (response) => {
      if (!response.ok()) problems.push(`${response.status()} ${response.url()}`)
    })
    await page.setViewportSize({ width: 320, height: 640 })
    await page.goto(address)

    await expect(page.locator('h1')).toHaveCount(1)
    await expect(page).toHaveTitle(/Grabmux/)
    await expect(page.locator('meta[name=description]')).toHaveAttribute('content', /.{50,}/)
    await expect(page.locator('link[rel=canonical]')).toHaveAttribute(
      'href',
      `https://grabmux.app${address === '/' ? '' : address}`,
    )
    await expect(page.locator('footer')).toContainText('not made, approved or sponsored by YouTube')
    await expect(page.locator('script:not([type="application/ld+json"])')).toHaveCount(0)
    const width = await page.evaluate(() => document.documentElement.scrollWidth)
    expect(width, 'fits the smallest phone').toBeLessThanOrEqual(320)

    for (const colorScheme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme })
      const { violations } = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
        .analyze()
      expect(violations.map(({ id, nodes }) => [id, nodes[0]?.html])).toEqual([])
    }
    expect(problems).toEqual([])
  })

  test(`${address} can be used with the keyboard alone`, async ({ page, browserName }) => {
    test.skip(browserName === 'webkit', 'Safari reaches links with Tab only when the user says so')
    await page.goto(address)
    const stops = page.locator('a, [tabindex="0"]')
    for (let place = 0; place < (await stops.count()); place++) {
      await page.keyboard.press('Tab')
      await expect(stops.nth(place)).toBeFocused()
      await expect(stops.nth(place)).toBeInViewport()
      await expect(stops.nth(place)).toHaveCSS('outline-style', 'solid')
    }
  })

  /** The speed that Lighthouse uses for a phone: a slow connection and a slow processor. */
  test(`${address} appears fast on a phone and does not jump`, async ({ browser, browserName }) => {
    test.skip(browserName !== 'chromium', 'Only Chromium measures this')
    const phone = await browser.newContext({
      viewport: { width: 412, height: 823 },
      deviceScaleFactor: 1.75,
      isMobile: true,
      hasTouch: true,
    })
    const page = await phone.newPage()
    const tools = await phone.newCDPSession(page)
    await tools.send('Network.enable')
    await tools.send('Network.emulateNetworkConditions', {
      offline: false,
      latency: 150,
      downloadThroughput: (1.6 * 1024 * 1024) / 8,
      uploadThroughput: (750 * 1024) / 8,
    })
    await tools.send('Emulation.setCPUThrottlingRate', { rate: 4 })
    await page.goto(address)
    const { largest, shift } = await page.evaluate(async () => {
      await document.fonts.ready
      const entries = (type: string) =>
        new Promise<PerformanceEntry[]>((resolve) => {
          const found: PerformanceEntry[] = []
          const observer = new PerformanceObserver((list) => found.push(...list.getEntries()))
          observer.observe({ type, buffered: true })
          setTimeout(() => resolve(found), 500)
        })
      const [paints, shifts] = await Promise.all([
        entries('largest-contentful-paint'),
        entries('layout-shift'),
      ])
      return {
        largest: paints.at(-1)?.startTime,
        shift: shifts.reduce(
          (sum, entry) => sum + (entry as unknown as { value: number }).value,
          0,
        ),
      }
    })
    await phone.close()
    expect(largest).toBeGreaterThan(0)
    expect(largest).toBeLessThanOrEqual(2500)
    expect(shift).toBeLessThanOrEqual(0.1)
  })
}

test('every answer forbids scripts, frames and other servers', async ({ request }) => {
  const { headers } = JSON.parse(
    readFileSync(path.join(import.meta.dirname, '../vercel.json'), 'utf8'),
  ) as { headers: { source: string; headers: { key: string; value: string }[] }[] }
  // The server of these tests leaves this one out, because it has no https:// address.
  const transport = headers[0]!.headers.find(({ key }) => key === 'Strict-Transport-Security')
  expect(transport?.value).toBe('max-age=63072000')

  for (const address of ['/', '/download', '/help/bot-check', '/share.jpg', '/not-a-page']) {
    const sent = (await request.get(address)).headers()
    const policy = sent['content-security-policy']!.split('; ')
    expect(policy).toContain("default-src 'none'")
    expect(policy).toContain("frame-ancestors 'none'")
    expect(policy).toContain("form-action 'none'")
    expect(policy).toContain("base-uri 'none'")
    // Nothing allows a script, and no part names another server or an exception.
    expect(policy.join(' ')).not.toMatch(/script|unsafe|https?:|\*/)
    expect(sent).toMatchObject({
      'x-content-type-options': 'nosniff',
      'x-frame-options': 'DENY',
      'referrer-policy': 'no-referrer',
      'cross-origin-opener-policy': 'same-origin',
      'permissions-policy': 'camera=(), geolocation=(), microphone=()',
    })
  }
})

test('titles and descriptions are different on every page', async ({ request }) => {
  const heads = await Promise.all(pages.map(async (address) => (await request.get(address)).text()))
  const all = (pattern: RegExp) => heads.map((html) => pattern.exec(html)?.[1])
  expect(new Set(all(/<title>(.*?)<\/title>/)).size).toBe(pages.length)
  expect(new Set(all(/<meta name="description" content="(.*?)"/)).size).toBe(pages.length)
})

test('no link inside the website is dead, and the sitemap has every page', async ({ page }) => {
  const targets = new Set<string>()
  for (const address of pages) {
    await page.goto(address)
    for (const href of await page
      .locator('a')
      .evaluateAll((links) => links.map((link) => (link as HTMLAnchorElement).href))) {
      if (href.startsWith('http://localhost:4180')) targets.add(href)
      else expect(href).toMatch(/^https:\/\//)
    }
  }
  for (const target of targets) {
    const { hash } = new URL(target)
    const answer = await page.goto(target)
    expect(answer?.status() ?? 200, target).toBe(200)
    if (hash) await expect(page.locator(hash)).toHaveCount(1)
  }
  const sitemap = await (await page.request.get('/sitemap.xml')).text()
  const listed = [...sitemap.matchAll(/<loc>https:\/\/grabmux\.app(.*?)<\/loc>/g)].map(
    ([, address]) => address || '/',
  )
  expect(listed.sort()).toEqual([...pages].sort())
})

test('the download button leads to the installer of the newest version', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByText(new RegExp(`version ${newest.version}`, 'i'))).toBeVisible()
  await page.getByRole('link', { name: 'Download for Windows 11' }).first().click()
  await expect(page).toHaveURL(/\/download$/)
  const button = page.getByRole('link', { name: `Download Grabmux ${newest.version}`, exact: true })
  await expect(button).toHaveAttribute('href', newest.url)
  await expect(page.getByText(newest.sha256)).toBeVisible()
  await expect(page.getByText(`Get-FileHash .\\${newest.name}`)).toBeVisible()
  await expect(page.getByText('Download only videos you own')).toBeVisible()
})

test('the Android app is offered only when it is published', async ({ page }) => {
  await page.goto('/')
  const button = page.getByRole('link', { name: 'Download for Android' })
  if (!android) {
    await expect(button).toHaveCount(0)
    await expect(page.locator('body')).not.toContainText('Android')
    return
  }
  await button.first().click()
  await expect(page).toHaveURL(/\/download#android$/)
  const file = page.getByRole('link', { name: `Download Grabmux ${android.version} for Android` })
  await expect(file).toHaveAttribute('href', android.url)
  await expect(page.getByText(android.sha256)).toBeVisible()
  await expect(page.getByText('on only one real phone so far')).toBeVisible()
})

test('the keyboard reaches the content first and shows where it is', async ({
  page,
  browserName,
}) => {
  test.skip(browserName === 'webkit', 'Safari reaches links with Tab only when the user says so')
  await page.goto('/download')
  await page.keyboard.press('Tab')
  const skip = page.getByRole('link', { name: 'Skip to the content' })
  await expect(skip).toBeFocused()
  await expect(skip).toBeInViewport()
  await page.keyboard.press('Enter')
  await expect(page.locator('main')).toBeFocused()
  if (android) await page.keyboard.press('Tab')
  await page.keyboard.press('Tab')
  const button = page.getByRole('link', { name: `Download Grabmux ${newest.version}`, exact: true })
  await expect(button).toBeFocused()
  await expect(button).toHaveCSS('outline-style', 'solid')
  await expect(page.getByRole('navigation').locator('[aria-current=page]')).toHaveText('Download')
})

test('an address that does not exist gets the real error page', async ({ page }) => {
  const answer = await page.goto('/this-is-not-a-page')
  expect(answer?.status()).toBe(404)
  await expect(page.locator('h1')).toHaveText('This page does not exist')
})
