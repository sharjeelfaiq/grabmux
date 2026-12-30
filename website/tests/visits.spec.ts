import { existsSync } from 'node:fs'
import path from 'node:path'
import { expect, test, type BrowserContext, type Page } from '@playwright/test'
import { TEST_SERVER } from '../scripts/test-server'

/**
 * Counting visits, with a stand-in for Google's script. It does what matters here: it sets the two cookies
 * and sends everything it is told. Nothing contacts Google, and vercel.json decides what may be sent.
 */
const ID = 'G-TEST000000'
const isBuilt = existsSync(path.join(import.meta.dirname, '../out/visits.js'))
test.skip(!isBuilt, 'This build has no ID for counting visits')

const STAND_IN = `{
  const send = (told) => window['ga-disable-${ID}'] ||
    fetch('https://region1.google-analytics.com/g/collect', {
      method: 'POST',
      body: JSON.stringify([...told]),
      // Like Google's own messages, it is sent even if the page is left at that moment.
      keepalive: true,
    })
  document.cookie = '_ga=GA1.1.1.1; path=/; max-age=1000'
  document.cookie = '_ga_TEST000000=GS2.1; path=/; max-age=1000'
  dataLayer.forEach(send)
  dataLayer.push = (told) => { send(told) }
}`

/** Everything that leaves for another server, and what Google is told. */
async function listen(context: BrowserContext) {
  const heard = { others: [] as string[], told: [] as unknown[][] }
  await context.route(/^https:/, async (route) => {
    const request = route.request()
    heard.others.push(request.url())
    if (request.url().startsWith(`https://www.googletagmanager.com/gtag/js?id=${ID}`)) {
      return route.fulfill({ body: STAND_IN, contentType: 'text/javascript' })
    }
    if (request.url().startsWith('https://region1.google-analytics.com/')) {
      heard.told.push(JSON.parse(request.postData() ?? '[]') as unknown[])
      return route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*' } })
    }
    // The page stays, as with a real download.
    return route.fulfill({ status: 204 })
  })
  return heard
}
const question = (page: Page) => page.getByRole('region', { name: 'Counting visits' })
const choose = (page: Page, name: string) => question(page).getByRole('button', { name }).click()
const cookies = async (context: BrowserContext) =>
  (await context.cookies()).map(({ name }) => name).sort()
/** Long enough for a script that would come although it may not. */
const settle = (page: Page) => page.waitForTimeout(500)

test('nothing is loaded, kept or sent before the answer and after "No thanks"', async ({
  page,
  context,
}) => {
  const heard = await listen(context)
  await page.goto('/')
  await expect(question(page)).toBeVisible()
  await settle(page)
  expect(await page.evaluate(() => localStorage.length)).toBe(0)
  await choose(page, 'No thanks')
  await expect(question(page)).toHaveCount(0)
  for (const address of ['/download', '/docs']) {
    await page.goto(address)
    await expect(page.getByRole('button', { name: 'Cookie choice' })).toBeVisible()
    await expect(question(page)).toHaveCount(0)
  }
  await settle(page)
  expect(heard.others).toEqual([])
  expect(await cookies(context)).toEqual([])
})

test('after "Allow", only the page, the website before it and the downloads are counted', async ({
  page,
  context,
}) => {
  const heard = await listen(context)
  await page.goto('/?utm_source=chatgpt.com&q=https://youtu.be/dQw4w9WgXcQ#private', {
    referer: 'https://www.google.com/search?q=private',
  })
  await choose(page, 'Allow')
  await expect.poll(() => heard.told.length).toBe(4)
  const [consent, , set, config] = heard.told
  expect(consent).toEqual([
    'consent',
    'default',
    {
      analytics_storage: 'granted',
      ad_storage: 'denied',
      ad_user_data: 'denied',
      ad_personalization: 'denied',
    },
  ])
  expect(set).toEqual([
    'set',
    {
      page_location: 'https://grabmux.app/?utm_source=chatgpt.com',
      page_referrer: 'https://www.google.com/',
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
    },
  ])
  expect(config?.slice(0, 2)).toEqual(['config', ID])
  expect(await cookies(context)).toEqual(['_ga', '_ga_TEST000000'])

  // The next page counts without asking.
  heard.told.length = 0
  await page.goto('/download')
  await expect.poll(() => heard.told.length).toBe(4)
  await expect(question(page)).toHaveCount(0)
  expect(heard.told[2]![1]).toMatchObject({ page_location: 'https://grabmux.app/download' })

  heard.told.length = 0
  const files = page.getByRole('link', { name: /^Download for / })
  await files.first().click()
  await expect.poll(() => heard.told).toEqual([['event', 'download_windows']])
  await files.last().click()
  await expect.poll(() => heard.told.at(-1)).toEqual(['event', 'download_android'])
})

test('a link typed into "Open in Grabmux" never reaches Google', async ({ page, context }) => {
  const heard = await listen(context)
  await page.route('**/home.js', async (route) => {
    const script = await (await route.fetch()).text()
    // A test has no app that could open it.
    const body = script.replace(/location\.href\s*=/, 'window.opened=')
    await route.fulfill({ body, contentType: 'text/javascript; charset=utf-8' })
  })
  const sent: string[] = []
  page.on('request', (one) => sent.push(`${one.url()} ${one.postData() ?? ''}`))
  await page.goto('/')
  await choose(page, 'Allow')
  await expect.poll(() => heard.told.length).toBe(4)
  const field = page.getByLabel('Paste a video link')
  await field.fill('https://www.tiktok.com/@someone/video/7300000000000000001')
  await field.press('Enter')
  await field.fill('https://example.com/7300000000000000001')
  await field.press('Enter')
  await expect(page.getByRole('form').or(page.locator('form'))).toContainText('another site')
  await settle(page)
  expect(sent.length).toBeGreaterThan(5)
  expect(sent.join('\n')).not.toMatch(/7300000000000000001|tiktok|example/)
})

test('"Cookie choice" takes the answer back, with the cookies', async ({ page, context }) => {
  const heard = await listen(context)
  await page.goto('/docs')
  await choose(page, 'Allow')
  await expect.poll(() => heard.told.length).toBe(4)
  const other = await context.newPage()
  await other.goto('/sites')
  await expect.poll(() => heard.told.length).toBe(8)

  await page.getByRole('button', { name: 'Cookie choice' }).click()
  await expect(question(page)).toContainText('Your answer until now: Allow.')
  await expect(question(page).getByRole('button', { name: 'Allow' })).toBeFocused()
  await Promise.all([page.waitForEvent('load'), choose(page, 'No thanks')])
  await expect(page.getByRole('button', { name: 'Cookie choice' })).toBeVisible()
  await settle(page)
  expect(await cookies(context)).toEqual([])
  heard.others.length = 0
  // The other tab follows, and so does the next page.
  await other.getByRole('link', { name: 'Terms' }).click()
  await expect(other).toHaveURL('/terms')
  await page.reload()
  await settle(page)
  expect(heard.others).toEqual([])
  expect(await cookies(context)).toEqual([])
})

test('who sends Global Privacy Control is not asked and not counted', async ({ page, context }) => {
  const heard = await listen(context)
  await page.goto('/')
  await choose(page, 'Allow')
  await expect.poll(() => heard.told.length).toBe(4)
  heard.others.length = 0
  await page.addInitScript(() =>
    Object.defineProperty(navigator, 'globalPrivacyControl', { value: true }),
  )
  await page.goto('/download')
  const choice = page.getByRole('button', { name: 'Cookie choice' })
  await expect(choice).toBeVisible()
  await expect(question(page)).toHaveCount(0)
  await choice.click()
  await expect(question(page)).toContainText('Global Privacy Control')
  await choose(page, 'Close')
  await expect(choice).toBeFocused()
  await settle(page)
  expect(heard.others).toEqual([])
  expect(await cookies(context)).toEqual([])
})

test('the question gives both answers the same look and covers nothing for good', async ({
  page,
}) => {
  for (const [width, height] of [
    [320, 640],
    [1280, 720],
  ] as const) {
    await page.setViewportSize({ width, height })
    await page.goto('/')
    const [allow, refuse] = await Promise.all(
      ['Allow', 'No thanks'].map(async (name) => {
        const button = question(page).getByRole('button', { name })
        const { width, height } = (await button.boundingBox())!
        return { width, height, look: await button.getAttribute('class') }
      }),
    )
    expect(allow).toEqual(refuse)
    expect(allow!.height).toBeGreaterThanOrEqual(48)
    const place = await question(page).boundingBox()
    expect(place!.y + place!.height).toBeCloseTo(height, 0)
    expect(place!.height, 'most of the window stays free').toBeLessThan(height * 0.36)
    for (const button of await page.locator('#story').getByRole('link', { name: /^Down/ }).all()) {
      const download = (await button.boundingBox())!
      expect(download.y + download.height).toBeLessThanOrEqual(place!.y)
    }
    await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight))
    const footer = (await page.getByRole('contentinfo').boundingBox())!
    const end = (await question(page).boundingBox())!
    expect(footer.y + footer.height).toBeLessThanOrEqual(end.y + 1)
  }
})

test('what the keyboard reaches is not under the question', async ({ page, browserName }) => {
  test.skip(browserName === 'webkit', 'Safari reaches links with Tab only when the user says so')
  await page.setViewportSize({ width: 412, height: 823 })
  await page.goto('/docs')
  for (let i = 0; i < 40; i++) {
    await page.keyboard.press('Tab')
    const isFree = await page.evaluate(async () => {
      for (let i = 0; i < 2; i++) await new Promise(requestAnimationFrame)
      const one = document.activeElement!
      const bar = document.querySelector('section[aria-label="Counting visits"]')!
      const isInside = bar.contains(one)
      return isInside || one.getBoundingClientRect().bottom <= bar.getBoundingClientRect().top
    })
    expect(isFree, `stop ${i + 1}`).toBe(true)
  }
})

test('the website works with a blocker and without JavaScript', async ({ page, browser }) => {
  await page.route(/google/, (route) => route.abort())
  await page.goto('/')
  await choose(page, 'Allow')
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Docs' }).click()
  await expect(page).toHaveURL('/docs')

  const context = await browser.newContext({ javaScriptEnabled: false })
  const plain = await context.newPage()
  await plain.goto(TEST_SERVER)
  await expect(plain.locator('h1')).toBeVisible()
  await expect(question(plain)).toHaveCount(0)
  await expect(plain.getByText('Cookie choice')).toHaveCount(0)
  await context.close()
})
