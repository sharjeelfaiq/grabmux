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
) as { newest: AppFile; android: AppFile }

/** The pages with the side bar of the docs, and the few that have a script. */
const isInDocs = (address: string) => /^\/(docs|help|sites|reliability)(\/|$)/.test(address)
const hasScript = (address: string) =>
  ['/', '/connect', '/download'].includes(address) || isInDocs(address)
const hasGuide = (address: string) => pages.includes(address)
/** The question about counting visits, see visits.spec.ts. */
const hasVisits = files.includes('visits.js')

/** What the camera of a phone reads. Without it, the button of that page is hidden. */
const CODE = `192.168.0.5,10.0.0.5/47653/${'0a'.repeat(32)}`

test('the words are in the typeface of the apps, from one file', async ({ page }) => {
  const files: string[] = []
  page.on('request', (request) => {
    if (request.resourceType() === 'font') files.push(new URL(request.url()).pathname)
  })
  await page.goto('/docs')
  const { isLoaded, first } = await page.evaluate(async () => {
    await document.fonts.ready
    const [first = ''] = getComputedStyle(document.querySelector('h1')!).fontFamily.split(',')
    return { first, isLoaded: document.fonts.check(`700 20px ${first}`) }
  })
  expect(first).toMatch(/letters/)
  expect(isLoaded).toBe(true)
  expect([...new Set(files)]).toEqual([expect.stringMatching(/google_sans_latin.*\.woff2$/)])
})

for (const address of pages) {
  const opened = address === '/connect' ? `${address}#${CODE}` : address
  test(`${address} is complete, accessible and loads only its own files`, async ({
    page,
    browserName,
  }) => {
    // Without a graphics card, the scene of the start page takes most of the time.
    if (address === '/') test.slow()
    const problems: string[] = []
    page.on('console', (message) => {
      // Without a graphics card, Chromium remarks that reading the picture of the scene is slow.
      if (message.text().includes('GPU stall due to ReadPixels')) return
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
    await expect(page.getByRole('contentinfo')).toContainText(
      'not made, approved or sponsored by YouTube',
    )
    await expect(page.getByRole('contentinfo').getByText('Made by Sharjeel Faiq')).toBeVisible()
    await expect(
      page.getByRole('contentinfo').getByRole('link', { name: 'Sharjeel Faiq', exact: true }),
    ).toHaveAttribute('href', '/about')
    const scripts = page.locator('script:not([type="application/ld+json"])')
    const asks = hasVisits && address !== '/connect'
    await expect(scripts).toHaveCount(Number(hasScript(address)) + Number(asks))
    if (asks) await expect(page.getByRole('region', { name: 'Counting visits' })).toBeInViewport()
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
      const endless = await page.evaluate(async () => {
        const targetOf = ({ effect }: Animation) =>
          effect instanceof KeyframeEffect ? effect.target : null
        // Firefox lets those in a closed answer wait until somebody opens it.
        const all = document.getAnimations().filter((one) => targetOf(one)?.checkVisibility())
        const ends = Promise.allSettled(all.map((one) => one.finished))
        await Promise.race([ends, new Promise((resolve) => setTimeout(resolve, 20_000))])
        return all
          .filter(({ playState }) => playState !== 'finished' && playState !== 'idle')
          .map((one) => {
            const target = targetOf(one)
            const name = one instanceof CSSTransition ? one.transitionProperty : one.id
            return `${name} of ${target?.tagName} ${target?.className}, ${one.playState}`
          })
      })
      expect(endless, 'nothing moves without end').toEqual([])
      const { violations } = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
        .analyze()
      expect(violations.map(({ id, nodes }) => [id, nodes[0]?.html])).toEqual([])
    }
    expect(problems).toEqual([])
  })

  test(`${address} can be used with the keyboard alone`, async ({ page, browserName }) => {
    test.skip(browserName === 'webkit', 'Safari reaches links with Tab only when the user says so')
    if (address === '/') test.slow()
    await page.goto(opened)
    // Tab reaches the chosen one of several choices, and the arrow keys reach the others.
    await page.evaluate(() => {
      const kinds =
        'a, summary, input:not([type=radio]), input:checked, button, [tabindex="0"], pre[tabindex]'
      for (const one of document.querySelectorAll<HTMLElement>(kinds))
        if (one.checkVisibility({ visibilityProperty: true })) one.dataset.stop = ''
    })
    const stops = page.locator('[data-stop]')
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

for (const width of [768, 1280, 1600]) {
  test(`no line moves when the typeface comes late, ${width} wide`, async ({
    browser,
    browserName,
  }) => {
    test.skip(browserName !== 'chromium', 'Only Chromium can be slowed down')
    test.setTimeout(90_000)
    const moved: string[] = []
    for (const address of [
      '/',
      '/docs',
      '/docs/install-on-windows',
      '/about',
      '/privacy',
      '/404',
    ]) {
      const window = await browser.newContext({ viewport: { width, height: 900 } })
      const page = await window.newPage()
      const tools = await window.newCDPSession(page)
      await tools.send('Network.enable')
      await tools.send('Network.emulateNetworkConditions', {
        offline: false,
        latency: 150,
        downloadThroughput: (1.6 * 1024 * 1024) / 8,
        uploadThroughput: (750 * 1024) / 8,
      })
      await tools.send('Emulation.setCPUThrottlingRate', { rate: 4 })
      await page.goto(address, { waitUntil: 'networkidle' })
      const shift = await page.evaluate(
        () =>
          new Promise<number>((done) => {
            let sum = 0
            new PerformanceObserver((list) => {
              for (const entry of list.getEntries())
                sum += (entry as unknown as { value: number }).value
            }).observe({ type: 'layout-shift', buffered: true })
            setTimeout(() => done(sum), 500)
          }),
      )
      // The start page shows its picture first and the typeface after it, see page.tsx.
      if (shift > (address === '/' ? 0.03 : 0.02)) moved.push(`${address}: ${shift}`)
      await window.close()
    }
    expect(moved).toEqual([])
  })
}

test('every answer forbids scripts, frames and other servers', async ({ request }) => {
  const { headers } = JSON.parse(
    readFileSync(path.join(import.meta.dirname, '../vercel.json'), 'utf8'),
  ) as { headers: { source: string; headers: { key: string; value: string }[] }[] }
  // The server of these tests leaves this one out, because it has no https:// address.
  const transport = headers[0]!.headers.find(({ key }) => key === 'Strict-Transport-Security')
  expect(transport?.value).toBe('max-age=63072000')

  const addresses = [
    '/',
    '/connect',
    '/docs',
    '/docs/only-the-sound',
    '/help/bot-check',
    '/sites',
    '/reliability',
    '/download',
    '/about',
    '/share.jpg',
    '/not-a-page',
  ]
  for (const address of addresses) {
    const sent = (await request.get(address)).headers()
    const policy = sent['content-security-policy']!.split('; ')
    expect(policy).toContain("default-src 'none'")
    expect(policy).toContain("frame-ancestors 'none'")
    expect(policy).toContain("form-action 'none'")
    expect(policy).toContain("base-uri 'none'")
    // Only pages with a script of their own allow it. No part names another server or an exception, except
    // the ones of Google Analytics where visits may be counted.
    const isCounted = (visits.id || process.env.VISITS_TEST_ID) && address !== '/connect'
    const google = isCounted
      ? ' https://www.googletagmanager.com https://*.google-analytics.com'
      : ''
    const script = isCounted ? ' https://www.googletagmanager.com/gtag/' : ''
    expect(policy.filter((part) => part.startsWith('script'))).toEqual(
      isCounted || hasScript(address) ? [`script-src 'self'${script}`] : [],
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
  // It reads the files alone, because drawing each page again and again only takes time.
  const read = async (address: string) => {
    const answer = await page.request.get(address)
    expect(answer.status(), address).toBe(200)
    return page.evaluate(
      (html) => {
        const all = new DOMParser().parseFromString(html, 'text/html')
        return {
          links: [...all.querySelectorAll('a[href]')].map((link) => link.getAttribute('href')!),
          ids: [...all.querySelectorAll('[id]')].map(({ id }) => id),
        }
      },
      await answer.text(),
    )
  }
  const targets = new Set<string>()
  for (const address of pages) {
    const { links } = await read(address)
    expect(links.length, address).toBeGreaterThan(0)
    for (const link of links) {
      const { href } = new URL(link, `${TEST_SERVER}${address}`)
      if (href.startsWith(TEST_SERVER)) targets.add(href)
      else expect(href).toMatch(/^https:\/\//)
    }
  }
  for (const target of targets) {
    const { ids } = await read(target)
    const id = decodeURIComponent(new URL(target).hash.slice(1))
    if (id)
      expect(
        ids.filter((one) => one === id),
        target,
      ).toHaveLength(1)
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
  await expect(page.getByText(`version ${newest.version}`).first()).toBeVisible()
  await page.locator('#story').getByRole('link', { name: 'Download for Windows' }).click()
  await expect(page).toHaveURL(/\/download$/)
  const button = page.getByRole('link', { name: 'Download for Windows 11', exact: true })
  await expect(button).toHaveAttribute('href', newest.url)
  await expect(page.getByText(newest.sha256)).toBeVisible()
  await expect(page.getByText(`Get-FileHash .\\${newest.name}`)).toBeVisible()
  await expect(page.getByText('Download only videos you own')).toBeVisible()
})

test('the start page shows the chosen step in the chosen app', async ({ page }) => {
  await page.goto('/')
  const names = ['Paste the link', 'Choose the quality', 'Press Download']
  const steps = page.getByRole('group', { name: 'Show the step' }).getByRole('radio')
  await expect(steps).toHaveCount(names.length)
  const isShown = (app: string, place: number) => {
    const screen = page.locator(`.stage .${app} .s${place + 1}`)
    return screen.evaluate((one) => {
      const { opacity, visibility } = getComputedStyle(one)
      return one.checkVisibility() && opacity === '1' && visibility === 'visible'
    })
  }
  for (const [app, other] of [
    ['pc', 'phone'],
    ['phone', 'pc'],
  ] as const) {
    await page.getByRole('radio', { name: app === 'pc' ? 'PC' : 'Phone', exact: true }).check()
    await expect(page.locator(`.stage .${other}`)).toBeHidden()
    await steps.first().focus()
    await steps.first().check()
    for (const [chosen, name] of names.entries()) {
      if (chosen > 0) await page.keyboard.press('ArrowDown')
      await expect(page.getByRole('radio', { name })).toBeChecked()
      for (const place of names.keys())
        await expect.poll(() => isShown(app, place)).toBe(place === chosen)
    }
  }
})

test.describe('the story of the start page', () => {
  test('is a scene that moves only while somebody scrolls', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'The others have no WebGL on GitHub')
    test.slow()
    await page.goto('/')
    const canvas = page.locator('#story canvas')
    await expect(canvas).toHaveAttribute('data-ready', '', { timeout: 20_000 })
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    const last = page.getByRole('heading', { name: 'Then it is on your PC or phone' })
    await expect(last).not.toBeInViewport()
    await page.evaluate(() => {
      const { height } = document.querySelector('#story')!.getBoundingClientRect()
      scrollTo(0, height - innerHeight)
    })
    await expect(last.locator('xpath=../..')).toHaveAttribute('data-on', '', { timeout: 15_000 })
    await expect(page.locator('.now b')).toHaveText('100%', { timeout: 15_000 })
    await expect(page.locator('.now span')).toHaveText('Saved')
  })

  for (const [name, options] of Object.entries({
    'less motion': { reducedMotion: 'reduce' },
    'no script': { javaScriptEnabled: false },
  } as const)) {
    test(`is told by still pictures with ${name}`, async ({ browser }) => {
      const context = await browser.newContext(options)
      const page = await context.newPage()
      const asked: string[] = []
      page.on('request', (request) => asked.push(request.url()))
      await page.goto('/')
      await expect(page.locator('#story canvas')).toBeHidden()
      await expect(page.locator('#story .still')).toHaveCount(5)
      for (const still of await page.locator('#story .still').all())
        await expect(still).toBeVisible()
      expect(asked.filter((address) => /scene\.js|\/3d-/.test(address))).toEqual([])
      await context.close()
    })
  }
})

test.describe('the docs', () => {
  const phone = { viewport: { width: 390, height: 780 } }

  test('find a guide by its name and by other words for it', async ({ page }) => {
    await page.goto('/docs')
    const field = page.getByLabel('Find a guide')
    const side = page.getByRole('navigation', { name: 'Guides' })
    const found = side.getByRole('listitem').getByRole('link').filter({ visible: true })
    const all = await found.count()
    expect(all).toBeGreaterThan(15)

    await page.keyboard.press('/')
    await expect(field).toBeFocused()
    await expect(field).toHaveValue('')
    await field.fill('MP3')
    await expect(found.filter({ hasText: 'Only the sound' })).toBeVisible()
    expect(await found.count()).toBeLessThan(all)
    await expect(side.getByRole('status')).toHaveText(`${await found.count()} found`)

    await field.fill('zzzz')
    await expect(found).toHaveCount(0)
    await expect(side.getByRole('status')).toContainText('Nothing found')
    await field.press('Escape')
    await expect(found).toHaveCount(all)
    await field.fill('smartscreen')
    await field.press('Enter')
    await expect(page).toHaveURL('/docs/install-on-windows')
  })

  test('open their side bar on a phone, also without a script', async ({ browser }) => {
    for (const javaScriptEnabled of [true, false]) {
      const context = await browser.newContext({ ...phone, javaScriptEnabled })
      const page = await context.newPage()
      await page.goto('/docs/only-the-sound')
      const menu = page.locator('#all-guides')
      await expect(menu).toBeHidden()
      await page.locator('.unfold').click()
      await expect(menu).toBeVisible()
      await expect(page.getByLabel('Find a guide')).toBeVisible({ visible: javaScriptEnabled })
      await menu.getByRole('button', { name: 'Close' }).click()
      await expect(menu).toBeHidden()
      await page.locator('.unfold').click()
      await menu.getByRole('link', { name: 'Subtitles' }).click()
      await expect(page).toHaveURL('/docs/subtitles')
      await expect(menu).toBeHidden()
      await context.close()
    }
  })

  test('mark the open page, and lead to the one before and after it', async ({ page }) => {
    await page.goto('/docs')
    const side = page.getByRole('navigation', { name: 'Guides' })
    await expect(side.locator('[aria-current=page]')).toHaveText('Quick start')
    const beside = page.getByRole('navigation', { name: 'The guides beside this one' })
    await beside.getByRole('link', { name: 'Next' }).click()
    await expect(page).toHaveURL('/docs/install-on-windows')
    await expect(side.locator('[aria-current=page]')).toHaveText('Install on Windows')
    await expect(beside.getByRole('link', { name: 'Before' })).toHaveAttribute('href', '/docs')
  })

  test('copy a command', async ({ page, browserName, context }) => {
    test.skip(browserName !== 'chromium', 'Only Chromium lets a test read what was copied')
    await context.grantPermissions(['clipboard-read', 'clipboard-write'])
    await page.goto('/docs/install-on-windows')
    const code = page.locator('.code').first()
    await code.getByRole('button', { name: 'Copy' }).click()
    await expect(code.getByRole('button')).toHaveText('Copied')
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
      await code.locator('code').textContent(),
    )
  })

  test('keep the addresses that the help had', async ({ page }) => {
    await page.goto('/help')
    await expect(page).toHaveURL('/docs')
  })

  test('hide what no published version has', async ({ page }) => {
    // The guide of the terminal comes with Windows 1.7.0.
    const isThere = hasGuide('/docs/save-from-a-terminal')
    await page.goto('/')
    await expect(page.getByRole('heading', { name: 'In a terminal' })).toHaveCount(isThere ? 1 : 0)
    await page.goto('/docs')
    const side = page.getByRole('navigation', { name: 'Guides' })
    await expect(side.getByText('Terminal', { exact: true })).toHaveCount(isThere ? 1 : 0)
  })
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
  // In a low window without the scene, which GitHub draws too slowly for a change of page.
  await page.setViewportSize({ width: 1280, height: 540 })
  await page.goto('/')
  await follow('Docs', '/docs')
  // The page says it when it is first drawn, a moment after its text is there. Some versions of the
  // other engines cannot do it, and change at once.
  if (browserName === 'chromium') await expect(html).toHaveAttribute('data-change', 'soft')
  // The page can be used as soon as it is there.
  await follow('Download', '/download')
  await page.goBack()
  await expect(page).toHaveURL('/docs')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await follow('Release notes', '/releases')
  if (browserName === 'chromium') await expect(html).toHaveAttribute('data-change', 'at once')
  else await expect(html).not.toHaveAttribute('data-change', 'soft')
})

test('the Android app is offered beside the one for Windows', async ({ page }) => {
  await page.goto('/')
  const button = page.getByRole('link', { name: 'Download for Android' })
  await button.first().click()
  await expect(page).toHaveURL(/\/download#android$/)
  const file = page.getByRole('link', { name: 'Download for Android', exact: true })
  await expect(file).toHaveAttribute('href', android.url)
  await expect(page.getByText(android.sha256)).toBeVisible()
  await expect(page.getByText('on only one real phone so far')).toBeVisible()
})

test.describe('the field "Open in Grabmux"', () => {
  const devices = {
    Windows: ['Mozilla/5.0 (Windows NT 10.0; Win64; x64)', /^grabmux:\/\/open\/https%3A%2F%2F/],
    Android: ['Mozilla/5.0 (Linux; Android 16; K)', /^intent:\/\/open\/.+browser_fallback_url=/],
    'another device': ['Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', null],
  } as const
  for (const [name, [userAgent, opens]] of Object.entries(devices)) {
    test(`works with the keyboard on ${name}`, async ({ browser }) => {
      // Without motion, so that no picture of the scene comes while this counts.
      const context = await browser.newContext({ userAgent, reducedMotion: 'reduce' })
      const page = await context.newPage()
      // A test cannot see which program a browser opens, so it reads the script's own words.
      const sent: string[] = []
      page.on('request', (request) => sent.push(request.url()))
      await page.route('**/home.js', async (route) => {
        const script = await (await route.fetch()).text()
        expect(script).toMatch(/location\.href\s*=/)
        const body = script.replace(/location\.href\s*=\s*(\w+)/, 'document.title=$1')
        await route.fulfill({ body, contentType: 'text/javascript; charset=utf-8' })
      })
      await page.goto('/')
      const field = page.getByLabel('Paste a video link')
      const answer = page.locator('#open-answer')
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
        // The button says it for a moment, and a second press for the same link does nothing (GM-646).
        const button = page.locator('.open button')
        await expect(button).toHaveText('Opening')
        const { width } = (await button.boundingBox())!
        await page.evaluate(() => (document.title = 'pressed again'))
        await button.click()
        expect(await page.title()).toBe('pressed again')
        await expect(button).toHaveText('Open in Grabmux')
        expect((await button.boundingBox())!.width).toBeCloseTo(width, 0)
        await button.click()
        await expect(page).toHaveTitle(opens)
        // A wrong link says at once what is wrong, and the button has its words again.
        await field.fill('https://example.com/a')
        await field.press('Enter')
        await expect(answer).toContainText('This link is from another site.')
        await expect(button).toHaveText('Open in Grabmux')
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
  const button = page.getByRole('link', { name: 'Download for Windows 11', exact: true })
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
