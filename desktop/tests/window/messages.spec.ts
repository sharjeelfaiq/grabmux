import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { fakeDetails, linkOf } from './fake-details'
import { fakeEngine } from './fake-engine'
import { launchApp, newProfile } from './launch'
import { pasteLink } from './paste'
import {
  addToQueue,
  button,
  download,
  menuLine,
  openPart,
  panel,
  queueRows,
  saveTo,
  useMenu,
} from './screen'

// What has just happened stands in one line at the bottom, which never moves the page.
let app: ElectronApplication
let page: Page

test.beforeEach(async () => {
  const videos = { works_00001: { title: 'Kites' }, works_00002: { title: 'Boats' } }
  app = await launchApp(newProfile(), [], fakeEngine(join(newProfile(), 'engine'), videos))
  page = await app.firstWindow()
  await saveTo(app, page, newProfile())
})
test.afterEach(() => app.close())

const news = (text: string) => page.getByText(text, { exact: true })
/** The dark line around a text, and how far it is above the end of the window. */
const lineOf = (text: string) =>
  news(text).evaluate((element) => {
    const { bottom, left, right } = element.parentElement!.getBoundingClientRect()
    return { below: innerHeight - bottom, middle: (left + right) / 2 - innerWidth / 2 }
  })
const topOf = (name: string) =>
  page.getByRole('heading', { name }).evaluate((element) => element.getBoundingClientRect().top)

test('says short news at the bottom, without moving the page, for some seconds', async () => {
  await addToQueue(page, 'works_00001')
  await openPart(page, 'Downloading')
  const text = 'Added to the queue: Kites'
  await expect(news(text)).toBeVisible()
  const { below, middle } = await lineOf(text)
  expect(below).toBe(16)
  expect(Math.abs(middle)).toBeLessThan(1)
  const before = await topOf('Next')
  await expect(news(text)).toHaveCount(0, { timeout: 10_000 })
  expect(await topOf('Next')).toBe(before)
})

test('keeps short news while the mouse is on them', async () => {
  await addToQueue(page, 'works_00001')
  const text = 'Added to the queue: Kites'
  // The computer of the tests has a mouse of its own, which can take the pointer away. So this one keeps moving.
  const { x, y } = (await news(text).boundingBox())!
  for (let i = 0; i < 18; i++) {
    await page.mouse.move(x + 5 + (i % 2), y + 5)
    await page.waitForTimeout(500)
  }
  await expect(news(text)).toBeVisible()
  await page.mouse.move(5, 5)
  await expect(news(text)).toHaveCount(0)
})

test('has Undo at the same place until something newer happens', async () => {
  await addToQueue(page, 'works_00001', 'works_00002')
  await openPart(page, 'Downloading')
  await button(page, 'More: Boats').click()
  await menuLine(page, 'Remove: Boats').click()
  await expect(queueRows(page)).toHaveCount(1)
  const text = 'Removed from the queue: Boats'
  expect((await lineOf(text)).below).toBe(16)
  // Longer than any other news.
  await page.waitForTimeout(11_000)
  await button(page, 'Undo').click()
  await expect(queueRows(page)).toHaveCount(2)
  await expect(news(text)).toHaveCount(0)

  await button(page, 'More: Boats').click()
  await menuLine(page, 'Remove: Boats').click()
  await addToQueue(page, 'works_00002')
  await expect(news('Added to the queue: Boats')).toBeVisible()
  await expect(button(page, 'Undo')).toHaveCount(0)
})

test('stands above the line while choosing', async () => {
  await download(page, 'works_00001')
  // Before its end, the other one would not wait.
  await expect(page.getByText('Saved and checked')).toBeVisible()
  await addToQueue(page, 'works_00002')
  // They stay as if the mouse rested on them, however slow this computer is.
  await news('Added to the queue: Boats').dispatchEvent('pointerover')
  await openPart(page, 'Saved')
  await useMenu(page, 'Kites', 'Select')
  const bar = await page.getByRole('group', { name: 'Chosen videos' }).boundingBox()
  const line = await news('Added to the queue: Boats').locator('..').boundingBox()
  expect(bar!.y - (line!.y + line!.height)).toBeCloseTo(16, 0)
})

test('has one heading for a problem, and says it once', async () => {
  const failure = { kind: 'private', log: 'D:/x.log', engineUpdate: 'none', signIn: 'none' }
  await fakeDetails(app, { failed_0001: { reply: { status: 'failed', failure } as never } })
  await pasteLink(page, linkOf('failed_0001'))
  const title = 'This video is private'
  await expect(panel(page).getByRole('heading')).toHaveText([title])
  const said = await panel(page).getByRole('alert').textContent()
  expect(said?.split(title)).toHaveLength(2)
  await expect(panel(page).getByRole('alert').locator('svg')).toBeVisible()
})
