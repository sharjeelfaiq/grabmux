import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { launchApp, newProfile } from './launch'
import { fullProfile, SAVED } from './many-videos'
import { menuLine, button, openPart } from './screen'

// Thousands of saved videos below each other, without a button that shows more.
let app: ElectronApplication
let page: Page
const photo = join(newProfile(), 'photo.png')
writeFileSync(
  photo,
  Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAAAAAA6fptVAAAACklEQVR4nGNgAAAAAgABSK+kcQAAAABJRU5ErkJggg==',
    'base64',
  ),
)
test.beforeEach(async () => {
  app = await launchApp(await fullProfile(photo))
  page = await app.firstWindow()
  await openPart(page, 'Saved')
  await expect(tile(SAVED)).toBeInViewport()
})
test.afterEach(() => app.close())

const list = () => page.getByRole('list', { name: 'Saved videos', exact: true })
const tile = (number: number) =>
  list()
    .getByRole('listitem')
    .filter({ has: page.getByText(`Saved video ${number}`, { exact: true }) })
const main = () => page.getByRole('main')
const place = () => main().evaluate((main) => main.scrollTop)
const drawn = () => list().getByRole('listitem').count()
/** In parts of the whole way. */
const goTo = (share: number) =>
  main().evaluate((main, share) => {
    main.scrollTop = share * (main.scrollHeight - main.clientHeight)
  }, share)
const numberInView = () =>
  list().evaluate((list) => {
    const { top } = list.closest('main')!.getBoundingClientRect()
    const first = [...list.children].find((tile) => tile.getBoundingClientRect().top >= top)
    return Number(first?.querySelector('p')?.textContent?.match(/\d+/)?.[0] ?? 0)
  })

test('goes on by itself, and is as long as all of them from the beginning', async () => {
  expect(await drawn()).toBeLessThan(200)
  await expect(button(page, 'Show more')).toHaveCount(0)
  await expect(tile(SAVED)).toHaveAttribute('aria-posinset', '1')
  await expect(tile(SAVED)).toHaveAttribute('aria-setsize', String(SAVED))
  const length = () => main().evaluate((main) => main.scrollHeight)
  const before = await length()
  await main().hover()
  for (let i = 0; i < 12; i++) await page.mouse.wheel(0, 900)
  await expect.poll(numberInView).toBeLessThan(SAVED - 100)
  // The scroll bar does not jump.
  expect(Math.abs((await length()) - before) / before).toBeLessThan(0.02)

  // Another part, and a video that was watched, change nothing about the place.
  const [at, number] = [await place(), await numberInView()]
  await openPart(page, 'Downloading')
  await expect(page.getByRole('heading', { name: 'Next', exact: true })).toBeVisible()
  await openPart(page, 'Saved')
  await expect.poll(place).toBe(at)
  expect(await numberInView()).toBe(number)

  // A press on the open part goes to the beginning.
  await openPart(page, 'Saved')
  await expect.poll(place).toBe(0)
})

test('goes far with the scroll bar, and to both ends with End and Home', async () => {
  await goTo(0.1)
  await expect.poll(numberInView).toBeLessThan(SAVED * 0.95)
  const then = Date.now()
  await page.keyboard.press('End')
  await expect(tile(1)).toBeInViewport({ timeout: 20_000 })
  const took = Date.now() - then
  test.info().annotations.push({ type: 'End', description: `${took} ms` })
  console.log(`The way to the end of ${SAVED} videos took ${took} ms, ${await drawn()} drawn`)
  await page.keyboard.press('Home')
  await expect.poll(place).toBe(0)

  // In a field, both keys belong to its words.
  await page.getByRole('textbox', { name: 'Video link' }).fill('kites')
  await page.keyboard.press('End')
  expect(await place()).toBe(0)
})

test('goes to the one that was seen last, also far away from the first one', async () => {
  await button(page, `Open photo: Saved video ${SAVED}`).click()
  const title = page.getByRole('main', { name: 'Watch' }).getByRole('heading')
  for (let number = SAVED - 1; number >= SAVED - 80; number--) {
    await page.keyboard.press('ArrowDown')
    await expect(title).toHaveText(`Saved video ${number}`)
  }
  await button(page, 'Back').click()
  await expect(tile(SAVED - 80)).toBeInViewport({ ratio: 0.9 })
})

test('has what is about all of them at its beginning', async () => {
  await button(page, 'More: All saved videos').click()
  await expect(menuLine(page, 'Send to phone')).toBeVisible()
  await menuLine(page, 'Clear history').click()
  await expect(page.getByRole('dialog', { name: 'Clear the history?' })).toBeVisible()
})
