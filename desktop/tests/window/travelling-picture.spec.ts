import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { fakeEngine, type Behaviour } from './fake-engine'
import { linkOf } from './fake-details'
import { launchApp, newProfile } from './launch'
import { pasteLink } from './paste'
import {
  addToQueue,
  button,
  downloadButton,
  lastDownload,
  now,
  openPart,
  panel,
  partButton,
  queueButton,
  queueRows,
  saveTo,
  stop,
  videoTitle,
} from './screen'

// The picture of a video goes from its panel to Downloading, and on to what it became. The other tests show that
// everything works without it, because they have no motion.
const PICTURE = `<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720"><rect width="1280" height="720" fill="teal"/></svg>`
let app: ElectronApplication
let page: Page

async function start(videos: Record<string, Behaviour>, hasMotion = true) {
  const profile = newProfile()
  app = await launchApp(profile, [], fakeEngine(join(profile, 'fake'), videos))
  page = await app.firstWindow()
  // The pictures are from the internet, which a test does not ask.
  await page.route(/ytimg\.com/, (route) =>
    route.fulfill({ contentType: 'image/svg+xml', body: PICTURE }),
  )
  await app.evaluate(({ ipcMain }, picture) => {
    ipcMain.removeHandler('picture:get')
    ipcMain.handle('picture:get', () => `data:image/svg+xml,${encodeURIComponent(picture)}`)
  }, PICTURE)
  await saveTo(app, page, newProfile())
  if (!hasMotion) return
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.evaluate(() => {
    for (const name of ['fade', 'short', 'long'])
      document.documentElement.style.setProperty(`--motion-${name}`, '30s')
    // Each picture that has ever been on its way.
    const seen: string[] = []
    Object.assign(globalThis, { seen })
    new MutationObserver((changes) => {
      for (const { addedNodes } of changes)
        for (const one of addedNodes)
          if (one instanceof HTMLElement && one.matches('.closing')) seen.push(one.innerHTML)
    }).observe(document.body, { childList: true })
  })
}
test.afterEach(() => app.close())

const copies = () => page.locator('.closing [data-grows]')
const howMany = () => page.evaluate(() => (globalThis as unknown as { seen: string[] }).seen.length)
type Box = { x: number; y: number; width: number; height: number }
const boxOf = async (one: ReturnType<typeof copies>): Promise<Box> => (await one.boundingBox())!
/** The panel shows less of the picture above and below, so only the middle and the width are the same. */
const isNear = (one: Box, other: Box, by = 12) => {
  const middle = ({ y, height }: Box) => y + height / 2
  return [one.x - other.x, one.width - other.width, middle(one) - middle(other)].every(
    (away) => Math.abs(away) < by,
  )
}
const goTo = (share: number) =>
  page.evaluate((share) => {
    for (const one of document.getAnimations()) {
      const { iterations, endTime } = one.effect!.getComputedTiming()
      if (iterations === Infinity) continue
      one.pause()
      one.currentTime = Number(endTime) * share
    }
  }, share)
/** Ends every motion. Says which one is left. */
const arrive = () =>
  expect
    .poll(() =>
      page.evaluate(() => {
        const moves = document.getAnimations().map((one) => {
          const isEndless = one.effect!.getComputedTiming().iterations === Infinity
          const { target } = one.effect as KeyframeEffect
          const about = [target?.nodeName, target?.className, one.playState, one.currentTime]
          if (!isEndless) one.finish()
          return about.join(' ')
        })
        const left = [...document.querySelectorAll('.closing, .leaving')]
        return left.map(({ className, childElementCount }) =>
          [className, childElementCount, ...moves].join('; '),
        )
      }),
    )
    .toEqual([])
/** Opens the panel, and waits for its picture. */
async function open(id: string) {
  await pasteLink(page, linkOf(id))
  await expect(videoTitle(page)).toBeVisible()
  await expect(panel(page).locator('[data-travels] img[data-loaded]')).toHaveCount(1)
  await arrive()
}
const picture = (where: ReturnType<typeof now>) => where.locator('[data-travels]').first()

/** Otherwise Grabmux would ask before it closes. */
async function end() {
  await arrive()
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await openPart(page, 'Downloading')
  await stop(page, 'First video')
  await expect(now(page)).toHaveCount(0)
}

const HANGS = { works_00001: { title: 'First video', download: 'hang' as const } }

test('goes from the panel to the top of Downloading', async () => {
  await start(HANGS)
  await open('works_00001')
  const from = await boxOf(panel(page).locator('[data-travels]'))
  await downloadButton(page).click({ force: true })
  await expect(copies()).toHaveCount(1)
  await goTo(0)
  expect(isNear(await boxOf(copies()), from)).toBe(true)
  // It lies above the panel that leaves.
  await expect(page.locator('body > :last-child')).toHaveClass('closing')
  await goTo(0.999)
  expect(isNear(await boxOf(copies()), await boxOf(picture(now(page))))).toBe(true)
  // The page is there already, and a press counts.
  await expect(partButton(page, 'Downloading')).toHaveAttribute('aria-current', 'page')
  await partButton(page, 'Saved').click({ force: true })
  await expect(partButton(page, 'Saved')).toHaveAttribute('aria-current', 'page')
  await arrive()
  expect(await howMany()).toBe(1)
  await end()
})

test('goes to its row in the queue while another one is saved', async () => {
  await start({ ...HANGS, works_00002: { title: 'Second video' } })
  await open('works_00001')
  await downloadButton(page).click({ force: true })
  await expect(now(page)).toBeVisible()
  await arrive()
  await open('works_00002')
  const from = await boxOf(panel(page).locator('[data-travels]'))
  await queueButton(page).click({ force: true })
  await expect(copies()).toHaveCount(1)
  await goTo(0)
  expect(isNear(await boxOf(copies()), from)).toBe(true)
  await goTo(0.999)
  expect(isNear(await boxOf(copies()), await boxOf(picture(queueRows(page).first())))).toBe(true)
  await arrive()
  expect(await howMany()).toBe(2)
  await end()
})

test('becomes the small picture of what was saved', async () => {
  await start({ works_00001: { title: 'First video' } })
  await open('works_00001')
  await downloadButton(page).click({ force: true })
  await expect(lastDownload(page)).toBeVisible({ timeout: 30_000 })
  await expect.poll(howMany).toBe(2)
  await goTo(0.999)
  const last = await boxOf(picture(lastDownload(page)))
  expect(isNear(await boxOf(copies().last()), last)).toBe(true)
  await arrive()
  await expect(lastDownload(page)).toContainText('Saved')
})

test('stands still when a download fails, and when a panel is only closed', async () => {
  await start({
    works_00001: {
      title: 'First video',
      download: { error: 'ERROR: [youtube] x: Video unavailable' },
    },
  })
  await open('works_00001')
  await page.keyboard.press('Escape')
  await expect(panel(page)).toHaveCount(0)
  await arrive()
  expect(await howMany()).toBe(0)
  await open('works_00001')
  await downloadButton(page).click({ force: true })
  await expect(page.getByRole('alert')).toBeVisible({ timeout: 30_000 })
  await arrive()
  // Only the way to Downloading.
  expect(await howMany()).toBe(1)
})

test('takes each video of a queue to the free place, and a point says that something is new', async () => {
  await start({
    works_00001: { title: 'First video' },
    works_00002: { title: 'Second video' },
    works_00003: { title: 'Third video' },
  })
  for (const id of ['works_00001', 'works_00002', 'works_00003']) {
    await open(id)
    await queueButton(page).click({ force: true })
    await expect(panel(page)).toHaveCount(0)
    await arrive()
  }
  await expect(queueRows(page)).toHaveCount(3)
  await expect(queueRows(page).locator('img[data-loaded]')).toHaveCount(3)
  const before = await howMany()
  await button(page, 'Start all').click({ force: true })
  await expect(page.getByRole('button', { name: 'Saved, 3 new' })).toBeVisible({ timeout: 60_000 })
  // One way for each of them, and never two.
  expect((await howMany()) - before).toBe(3)
  await arrive()
  await openPart(page, 'Saved')
  await expect(button(page, 'Saved')).toHaveAttribute('aria-current', 'page')
  await openPart(page, 'Downloading')
  await expect(button(page, 'Saved')).toBeVisible()
})

test('moves nothing behind a panel or on another page', async () => {
  await start({ works_00001: { title: 'First video' }, works_00002: { title: 'Second video' } })
  await addToQueue(page, 'works_00001')
  await button(page, 'Start all').click({ force: true })
  await button(page, 'Settings').click({ force: true })
  await arrive()
  const before = await howMany()
  await expect(page.getByRole('button', { name: 'Saved, 1 new' })).toBeVisible({ timeout: 30_000 })
  expect(await howMany()).toBe(before)
  await expect(page.getByRole('heading', { name: 'Settings', level: 1 })).toBeVisible()
})

test('is at its place at once with less motion, and the point is there', async () => {
  await start({ works_00001: { title: 'First video' } }, false)
  await pasteLink(page, linkOf('works_00001'))
  await downloadButton(page).click()
  await expect(lastDownload(page)).toBeVisible({ timeout: 30_000 })
  await expect(copies()).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Saved, 1 new' })).toBeVisible()
})
