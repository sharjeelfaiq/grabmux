import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { AxeBuilder } from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import { TEST_SERVER } from '../scripts/test-server'
import visits from '../src/content/visits.json' with { type: 'json' }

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

/** From the version that understands the address on, see hasSites in src/lib/site.ts. */
const hasField = files.includes('open-in-app.js')
/** The question about counting visits, see visits.spec.ts. */
const hasVisits = files.includes('visits.js')

/** What the camera of a phone reads. Without it, the button of that page is hidden. */
const CODE = `192.168.0.5,10.0.0.5/47653/${'0a'.repeat(32)}`

for (const address of pages) {
  const opened = address === '/connect' ? `${address}#${CODE}` : address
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
      if (!request.url().startsWith(`${TEST_SERVER}/`)) problems.push(request.url())
    })
    page.on('response', (response) => {
      if (!response.ok()) problems.push(`${response.status()} ${response.url()}`)
    })
    await page.setViewportSize({ width: 320, height: 640 })
    await page.goto(opened)

    await expect(page.locator('h1')).toHaveCount(1)
    await expect(page).toHaveTitle(/Grabmux/)
    await expect(page.locator('meta[name=description]')).toHaveAttribute('content', /.{50,}/)
    await expect(page.locator('link[rel=canonical]')).toHaveAttribute(
      'href',
      `https://grabmux.app${address === '/' ? '' : address}`,
    )
    await expect(page.locator('footer')).toContainText('not made, approved or sponsored by YouTube')
    await expect(page.locator('footer').getByText('Made by Sharjeel Faiq')).toBeVisible()
    await expect(
      page.locator('footer').getByRole('link', { name: 'Sharjeel Faiq', exact: true }),
    ).toHaveAttribute('href', 'https://github.com/sharjeelfaiq')
    const scripts = page.locator('script:not([type="application/ld+json"])')
    await expect(scripts).toHaveCount(
      address === '/connect' ? 1 : Number(address === '/' && hasField) + Number(hasVisits),
    )
    if (hasVisits && address !== '/connect') {
      await expect(page.getByRole('region', { name: 'Counting visits' })).toBeInViewport()
    }
    const width = await page.evaluate(() => document.documentElement.scrollWidth)
    expect(width, 'fits the smallest phone').toBeLessThanOrEqual(320)
    // axe looks at the size of links and buttons below, but not at the size of the text.
    const small = await page.evaluate(() =>
      [...document.body.querySelectorAll('*')]
        .filter((one) =>
          [...one.childNodes].some((node) => node.nodeType === 3 && node.nodeValue?.trim()),
        )
        .filter((one) => one.checkVisibility() && parseFloat(getComputedStyle(one).fontSize) < 14)
        .map((one) => one.textContent),
    )
    expect(small, 'text that is too small to read').toEqual([])

    for (const colorScheme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme })
      // The colours change softly, and it is about those that stay.
      await page.evaluate(() =>
        Promise.allSettled(document.getAnimations().map((one) => one.finished)),
      )
      const { violations } = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
        .analyze()
      expect(violations.map(({ id, nodes }) => [id, nodes[0]?.html])).toEqual([])
    }
    expect(problems).toEqual([])
  })

  test(`${address} can be used with the keyboard alone`, async ({ page, browserName }) => {
    test.skip(browserName === 'webkit', 'Safari reaches links with Tab only when the user says so')
    await page.goto(opened)
    // Tab reaches the chosen one of several choices, and the arrow keys reach the others.
    const stops = page.locator('a, input:not([type=radio]), input:checked, button, [tabindex="0"]')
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
    await page.goto(opened)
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

  const addresses = ['/', '/connect', '/download', '/help/bot-check', '/share.jpg', '/not-a-page']
  for (const address of addresses) {
    const sent = (await request.get(address)).headers()
    const policy = sent['content-security-policy']!.split('; ')
    expect(policy).toContain("default-src 'none'")
    expect(policy).toContain("frame-ancestors 'none'")
    expect(policy).toContain("form-action 'none'")
    expect(policy).toContain("base-uri 'none'")
    // Only two pages allow a script of their own. No part names another server or an exception, except
    // the ones of Google Analytics where visits may be counted.
    const isCounted = (visits.id || process.env.VISITS_TEST_ID) && address !== '/connect'
    const google = isCounted
      ? ' https://www.googletagmanager.com https://*.google-analytics.com'
      : ''
    const script = isCounted ? ' https://www.googletagmanager.com/gtag/' : ''
    expect(policy.filter((part) => part.startsWith('script'))).toEqual(
      isCounted || ['/', '/connect'].includes(address) ? [`script-src 'self'${script}`] : [],
    )
    expect(policy).toContain(`img-src 'self'${google}`)
    expect(policy).toContain(`connect-src ${address === '/connect' ? "'none'" : `'self'${google}`}`)
    const rest = policy.filter((part) => !/^(script|img|connect)-src/.test(part))
    expect(rest.join(' ')).not.toMatch(/unsafe|https?:|\*/)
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
  // It opens every page twice. That alone takes Firefox 20 to 30 seconds on GitHub.
  test.setTimeout(90_000)
  const targets = new Set<string>()
  for (const address of pages) {
    await page.goto(address)
    for (const href of await page
      .locator('a')
      .evaluateAll((links) => links.map((link) => (link as HTMLAnchorElement).href))) {
      if (href.startsWith(TEST_SERVER)) targets.add(href)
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
  // This one means nothing without a code.
  expect(listed.sort()).toEqual(pages.filter((address) => address !== '/connect').sort())
})

test('the page that a camera opens hands a code to the app, and nothing else', async ({ page }) => {
  const button = page.getByRole('link', { name: 'Open in Grabmux' })
  await page.goto(`/connect#${CODE}`)
  await expect(button).toHaveAttribute('href', `grabmux://connect/${CODE}`)
  await expect(page.getByText('There is no code in this address')).toBeHidden()
  for (const other of ['', '#', '#javascript:alert(1)', `#${CODE}/../../open/x`, '#1.2.3.4/1/a']) {
    await page.goto('/')
    await page.goto(`/connect${other}`)
    await expect(page.getByText('There is no code in this address')).toBeVisible()
    await expect(button).toBeHidden()
  }
  const links = await page.request.get('/.well-known/assetlinks.json')
  expect(await links.json()).toMatchObject([{ target: { package_name: 'app.grabmux' } }])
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

test('the start page shows the screen of the chosen step', async ({ page }) => {
  await page.goto('/')
  const steps = page.getByRole('radio')
  const screens = page.locator('.tour-screen')
  const names = ['Paste the link', 'Choose the quality', 'Press Download']
  await expect(steps).toHaveCount(names.length)
  await steps.first().focus()
  for (const [chosen, name] of names.entries()) {
    if (chosen > 0) await page.keyboard.press('ArrowDown')
    await expect(page.getByRole('radio', { name: `${chosen + 1}. ${name}` })).toBeChecked()
    for (const place of names.keys()) {
      await expect(screens.nth(place)).toBeVisible({ visible: place === chosen })
    }
  }
  await steps.first().click()
  await expect(screens.first()).toBeVisible()
})

test('a chosen step appears softly, but only where motion is wanted', async ({ page }) => {
  const appearing = () =>
    page.evaluate(() =>
      document
        .getAnimations()
        .some((one) => one instanceof CSSAnimation && one.animationName === 'appears'),
    )
  await page.goto('/')
  // Long enough to look at it.
  await page.evaluate(() => document.documentElement.style.setProperty('--motion-short', '20s'))
  const steps = page.getByRole('radio')
  await steps.first().focus()
  expect(await appearing(), 'nothing plays by itself').toBe(false)
  await steps.nth(1).click()
  expect(await appearing()).toBe(true)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await steps.nth(2).click()
  await expect(page.locator('.tour-screen').nth(2)).toHaveCSS('opacity', '1')
  expect(await appearing()).toBe(false)
})

test('one page leads softly to the next, but only where motion is wanted', async ({
  page,
  browserName,
}) => {
  await page.addInitScript(() =>
    addEventListener('pagereveal', (event) => {
      document.documentElement.dataset.change = event.viewTransition ? 'soft' : 'at once'
    }),
  )
  const follow = async (name: string, address: string) => {
    await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name }).click()
    await expect(page).toHaveURL(address)
    await expect(page.locator('h1')).toBeVisible()
  }
  const html = page.locator('html')
  await page.goto('/')
  await follow('Help', '/help')
  // The page says it when it is first drawn, a moment after its text is there. Some versions of the
  // other engines cannot do it, and change at once.
  if (browserName === 'chromium') await expect(html).toHaveAttribute('data-change', 'soft')
  // The page can be used as soon as it is there.
  await follow('Download', '/download')
  await page.goBack()
  await expect(page).toHaveURL('/help')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await follow('Release notes', '/releases')
  if (browserName === 'chromium') await expect(html).toHaveAttribute('data-change', 'at once')
  else await expect(html).not.toHaveAttribute('data-change', 'soft')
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

test.describe('the field "Open in Grabmux"', () => {
  test('is there only when the newest version can open its address', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByRole('button', { name: 'Open in Grabmux' })).toHaveCount(
      hasField ? 1 : 0,
    )
  })

  const devices = {
    Windows: ['Mozilla/5.0 (Windows NT 10.0; Win64; x64)', /^grabmux:\/\/open\/https%3A%2F%2F/],
    Android: ['Mozilla/5.0 (Linux; Android 16; K)', /^intent:\/\/open\/.+browser_fallback_url=/],
    'another device': ['Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', null],
  } as const
  for (const [name, [userAgent, opens]] of Object.entries(devices)) {
    test(`works with the keyboard on ${name}`, async ({ browser }) => {
      test.skip(!hasField, 'Not published yet')
      const context = await browser.newContext({ userAgent })
      const page = await context.newPage()
      // A test cannot see which program a browser opens, so it reads the script's own words.
      const sent: string[] = []
      page.on('request', (request) => sent.push(request.url()))
      await page.route('**/open-in-app.js', async (route) => {
        const script = await (await route.fetch()).text()
        expect(script).toMatch(/location\.href\s*=/)
        const body = script.replace(/location\.href\s*=\s*(\w+)/, 'document.title=$1')
        await route.fulfill({ body, contentType: 'text/javascript; charset=utf-8' })
      })
      await page.goto('/')
      const field = page.getByLabel('Paste a video link')
      const answer = page.getByRole('status')
      const title = await page.title()

      await field.press('Enter')
      await expect(answer).toHaveText('Paste the link of a video.')
      await expect(field).toHaveAttribute('aria-invalid', 'true')
      await field.fill('https://example.com/a')
      await page.keyboard.press('Tab')
      await page.keyboard.press('Enter')
      await expect(answer).toContainText('This link is from another site.')
      await expect(field).toBeFocused()
      expect(await page.title()).toBe(title)

      // Pictures further down load only when they come near. They must not come while this counts.
      await page.evaluate(() => {
        for (const picture of document.images) picture.loading = 'eager'
      })
      await page.waitForFunction(() =>
        [...document.images].every(({ complete, naturalWidth }) => complete && naturalWidth > 0),
      )
      const before = sent.length
      await field.fill('https://www.tiktok.com/@someone/video/7300000000000000001?_r=1')
      await field.press('Enter')
      if (opens) {
        await expect(answer).toContainText('Your browser may ask')
        await expect(page).toHaveTitle(opens)
        expect(await page.title()).not.toContain('_r')
      } else {
        await expect(answer).toContainText('Grabmux is for Windows 11 and Android.')
        expect(await page.title()).toBe(title)
      }
      expect(sent.length, 'the link leaves the page only to the app').toBe(before)
      expect(page.url()).toBe(`${TEST_SERVER}/`)
      await context.close()
    })
  }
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
  await page.keyboard.press('Tab')
  const button = page.getByRole('link', { name: `Download Grabmux ${newest.version}`, exact: true })
  await expect(button).toBeFocused()
  await expect(button).toHaveCSS('outline-style', 'solid')
  await expect(
    page.getByRole('navigation', { name: 'Main' }).locator('[aria-current=page]'),
  ).toHaveText('Download')
})

test('an address that does not exist gets the real error page', async ({ page }) => {
  const answer = await page.goto('/this-is-not-a-page')
  expect(answer?.status()).toBe(404)
  await expect(page.locator('h1')).toHaveText('This page does not exist')
})
