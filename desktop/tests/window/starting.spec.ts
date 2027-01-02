import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { linkOf } from './fake-details'
import { fakeEngine } from './fake-engine'
import { launchApp, newProfile } from './launch'
import { pasteLink } from './paste'
import { button, downloadButton, panel, savedTiles, saveTo } from './screen'

// What Download looks like from the press until the download has begun (GM-632).
let app: ElectronApplication
let page: Page

test.beforeEach(async () => {
  const videos = { works_00001: { title: 'Kites' } }
  app = await launchApp(newProfile(), [], fakeEngine(join(newProfile(), 'engine'), videos))
  page = await app.firstWindow()
  await saveTo(app, page, newProfile())
  await pasteLink(page, linkOf('works_00001'))
  await expect(downloadButton(page)).toBeEnabled()
})
test.afterEach(() => app.close())

/** Each start waits so long, or is refused with this sentence. */
const slow = (channel: string, ms: number, refusal?: string) =>
  app.evaluate(
    ({ ipcMain }, { channel, ms, refusal }) => {
      type Handler = (...args: unknown[]) => unknown
      const { _invokeHandlers: handlers } = ipcMain as unknown as {
        _invokeHandlers: Map<string, Handler>
      }
      const real = handlers.get(channel)!
      Object.assign(globalThis, { starts: 0 })
      ipcMain.removeHandler(channel)
      ipcMain.handle(channel, async (...args) => {
        ;(globalThis as unknown as { starts: number }).starts++
        await new Promise((done) => setTimeout(done, ms))
        return refusal
          ? { ok: false, problem: 'not-enough-space', message: refusal }
          : real(...args)
      })
    },
    { channel, ms, refusal },
  )
const starts = () => app.evaluate(() => (globalThis as unknown as { starts: number }).starts)
const look = () =>
  panel(page)
    .getByRole('button', { name: /^(Download|Starting)/ })
    .evaluate((part) => {
      const { color, backgroundColor, borderRadius } = getComputedStyle(part)
      return { color, backgroundColor, borderRadius, width: part.getBoundingClientRect().width }
    })

test('stays yellow while it starts slowly, says so, and starts once', async () => {
  await slow('download:start', 2000)
  await page.mouse.move(2, 2)
  const before = await look()
  await downloadButton(page).evaluate((part: HTMLButtonElement) => {
    for (let i = 0; i < 5; i++) part.click()
  })
  const starting = button(page, 'Starting...')
  await expect(starting).toBeVisible()
  await expect.poll(look).toEqual({ ...before, borderRadius: '12px' })
  await expect(starting).toBeEnabled()
  await expect(starting).toHaveAttribute('aria-busy', 'true')
  await expect(
    panel(page)
      .getByRole('status')
      .filter({ hasText: /^Starting$/ }),
  ).toHaveCount(1)
  await starting.click()
  await expect(await savedTiles(page)).toHaveCount(1)
  expect(await starts()).toBe(1)
})

test('says nothing new when the start is quick', async () => {
  await slow('download:start', 50)
  await page.evaluate(() => {
    const seen = ((globalThis as unknown as { seen: string[] }).seen = []) as string[]
    new MutationObserver(() => seen.push(document.body.textContent ?? '')).observe(document.body, {
      subtree: true,
      childList: true,
      characterData: true,
    })
  })
  await downloadButton(page).click()
  await expect(await savedTiles(page)).toHaveCount(1)
  const seen = await page.evaluate(() => (globalThis as unknown as { seen: string[] }).seen)
  expect(seen.filter((text) => text.includes('Starting...'))).toEqual([])
})

test('is as before when the start is refused, with the reason beside it', async () => {
  await slow('download:start', 500, 'Not enough space: made up for this test.')
  const before = await look()
  await downloadButton(page).click()
  await expect(button(page, 'Starting...')).toBeVisible()
  await expect(panel(page).getByText('Not enough space: made up for this test.')).toBeVisible()
  await page.mouse.move(2, 2)
  await expect(downloadButton(page)).toBeEnabled()
  await expect.poll(look).toEqual(before)
})

test('keeps Later as it is while the video goes into the queue', async () => {
  await slow('queue:add', 1000)
  const later = panel(page).getByRole('button', { name: /^Later: / })
  await later.click()
  await expect(later).toHaveAttribute('aria-busy', 'true')
  await expect(later).toHaveText('Later')
  await expect(downloadButton(page)).toBeEnabled()
  await downloadButton(page).click()
  await expect(panel(page)).toHaveCount(0)
  expect(await starts()).toBe(1)
})

test('measures how long a start takes', async () => {
  const ms = await downloadButton(page).evaluate(async (part: HTMLButtonElement) => {
    const start = performance.now()
    part.click()
    while (part.isConnected) await new Promise(requestAnimationFrame)
    return Math.round(performance.now() - start)
  })
  console.log(`     A start took ${ms} ms`)
  await expect(await savedTiles(page)).toHaveCount(1)
  expect(ms).toBeLessThan(2000)
})
