import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import type { GrabmuxApi } from '../../../shared/src/api'
import { linkOf } from './fake-details'
import { fakeEngine } from './fake-engine'
import { launchApp, newProfile } from './launch'
import {
  menuLine,
  addToQueue,
  openPart,
  queueRows,
  savedTiles,
  saveTo,
  stop,
  useMenu,
} from './screen'

// Waiting videos are dragged with the real mouse. Which one makes room when is in unit/queue/order.test.ts.
const NAMES = ['First', 'Second', 'Third', 'Fourth']
const known = Object.fromEntries([
  ...NAMES.map((title, index) => [`works_0000${index + 1}`, { title }] as const),
  ['hangs_00001', { title: 'Endless', download: 'hang' as const }],
])
let app: ElectronApplication
let page: Page
let profile: string
let engine: string

async function open() {
  app = await launchApp(profile, [], engine)
  page = await app.firstWindow()
}
test.beforeEach(async () => {
  profile = newProfile()
  engine = fakeEngine(join(profile, 'fake'), known)
  await open()
  await saveTo(app, page, newProfile())
})
test.afterEach(() => app.close())

const row = (title: string) => queueRows(page).filter({ hasText: title })
const order = () =>
  queueRows(page).evaluateAll((rows) =>
    rows.map((row) => row.querySelector('p')!.textContent.trim()),
  )
/** The words of the row, where the mouse picks it up. */
const wordsOf = async (title: string) => {
  // The closed menu has the title too.
  const box = (await row(title).getByText(title, { exact: true }).first().boundingBox())!
  return { x: box.x + 10, y: box.y + box.height / 2 }
}
/** So far below or above another row, with the button still down. */
async function dragTo(title: string, other: string, further: number) {
  const [from, to] = [await wordsOf(title), await wordsOf(other)]
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  await page.mouse.move(from.x, from.y + Math.sign(to.y - from.y) * 10)
  await page.mouse.move(from.x + 20, to.y + further, { steps: 5 })
  await expect(row(title)).toHaveAttribute('data-held', 'true')
}
const four = () => addToQueue(page, 'works_00001', 'works_00002', 'works_00003', 'works_00004')

test('puts a video to another place, both ways, and remembers it', async () => {
  await four()
  await dragTo('First', 'Third', 10)
  // The others have made room already.
  await expect
    .poll(async () => (await wordsOf('Second')).y)
    .toBeLessThan((await wordsOf('First')).y)
  expect(await order()).toEqual(['First', 'Second', 'Third', 'Fourth'])
  await page.mouse.up()
  await expect.poll(order).toEqual(['Second', 'Third', 'First', 'Fourth'])
  await expect(page.getByRole('status').filter({ hasText: '3 of 4' })).toBeAttached()
  // Nothing of the drag is left on the rows.
  await expect(page.locator('[data-held=true]')).toHaveCount(0)
  const moved = () =>
    queueRows(page).evaluateAll((rows) => rows.map((row) => getComputedStyle(row).translate))
  await expect.poll(moved).toEqual(['none', 'none', 'none', 'none'])

  await dragTo('Fourth', 'Second', -400)
  await page.mouse.up()
  await expect.poll(order).toEqual(['Fourth', 'Second', 'Third', 'First'])
  await app.close()
  await open()
  await openPart(page, 'Downloading')
  await expect.poll(order).toEqual(['Fourth', 'Second', 'Third', 'First'])
})

test('puts it back with Escape, and leaves a press and the menu alone', async () => {
  await four()
  await dragTo('First', 'Fourth', 0)
  await page.keyboard.press('Escape')
  await expect(page.locator('[data-held=true]')).toHaveCount(0)
  await page.mouse.up()
  expect(await order()).toEqual(['First', 'Second', 'Third', 'Fourth'])
  const { x, y } = await wordsOf('Second')
  await page.mouse.click(x, y)
  await expect(page.locator('[data-held=true]')).toHaveCount(0)

  await useMenu(page, 'Third', 'To the top')
  await expect.poll(order).toEqual(['Third', 'First', 'Second', 'Fourth'])
  await expect(page.getByRole('status').filter({ hasText: '1 of 4' })).toBeAttached()
  await expect(menuLine(page, 'To the top: Third')).toBeDisabled()
  await menuLine(page, 'To the end: Third').click()
  await expect.poll(order).toEqual(['First', 'Second', 'Fourth', 'Third'])
})

test('leaves the menu closed when it is closed while its video moves', async () => {
  await four()
  await row('Third').getByRole('button', { name: 'More: Third' }).click()
  const up = menuLine(page, 'Move up: Third')
  // At once, before Grabmux has answered.
  await up.evaluate((line: HTMLElement) => {
    line.click()
    line.closest<HTMLElement>('[popover]')!.hidePopover()
  })
  await expect.poll(order).toEqual(['First', 'Third', 'Second', 'Fourth'])
  await page.waitForTimeout(300)
  await expect(up).toBeHidden()
})

test('moves a list as one, and a video of it only inside the list', async () => {
  // Links from one file stay together as a list.
  const links = ['works_00001', 'works_00002'].map((id) => linkOf(id))
  await page.evaluate(
    (links) =>
      (window as unknown as { grabmux: GrabmuxApi }).grabmux.addLinksToQueue({
        links,
        group: 'Kites',
      }),
    links,
  )
  await addToQueue(page, 'works_00003', 'works_00004')
  const outer = () =>
    page
      .getByRole('list', { name: 'Videos in the queue' })
      .evaluate((list) => [...list.children].map((row) => row.querySelector('p')!.textContent))
  await expect.poll(outer).toEqual(['Kites', 'Third', 'Fourth'])
  await page.getByRole('button', { name: 'Show 2 videos' }).click()
  const inside = page.getByRole('list', { name: 'Videos of Kites' }).getByRole('listitem')
  await expect(inside).toHaveCount(2)
  const first = (await inside.first().locator('p').first().textContent())!

  // However far down the mouse goes, it does not leave the list.
  const [box, last] = [(await inside.first().boundingBox())!, await wordsOf('Fourth')]
  await page.mouse.move(box.x + 150, box.y + 10)
  await page.mouse.down()
  await page.mouse.move(box.x + 150, box.y + 30)
  await page.mouse.move(last.x, last.y, { steps: 5 })
  await expect(inside.first()).toHaveAttribute('data-held', 'true')
  await page.mouse.up()
  await expect(inside.last()).toContainText(first)
  expect(await outer()).toEqual(['Kites', 'Third', 'Fourth'])

  await page.getByRole('button', { name: 'Hide the videos' }).click()
  await dragTo('Kites', 'Fourth', 10)
  await page.mouse.up()
  await expect.poll(outer).toEqual(['Third', 'Fourth', 'Kites'])
})

test('scrolls when the mouse comes near the edge', async () => {
  await four()
  await page.setViewportSize({ width: 900, height: 420 })
  const { x, y } = await wordsOf('First')
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x, y + 10)
  await page.mouse.move(x, 412, { steps: 5 })
  const scrolled = () => page.getByRole('main').evaluate((main) => main.scrollTop)
  await expect.poll(scrolled).toBeGreaterThan(20)
  // It ends at the end of the list.
  await page.waitForTimeout(1500)
  await page.mouse.up()
  await expect.poll(order).toEqual(['Second', 'Third', 'Fourth', 'First'])
})

test('keeps hold of a video while the queue starts another one', async () => {
  await addToQueue(page, 'hangs_00001', 'works_00001', 'works_00002')
  await dragTo('Second', 'First', -5)
  // As another part of Grabmux or a chosen time would do it.
  await page.evaluate(() => (window as unknown as { grabmux: GrabmuxApi }).grabmux.startQueue())
  await expect(row('Endless')).toHaveCount(0)
  await expect(row('Second')).toHaveAttribute('data-held', 'true')
  const { x, y } = await wordsOf('First')
  await page.mouse.move(x, y - 10)
  await page.mouse.up()
  await expect.poll(order).toEqual(['Second', 'First'])
  await stop(page, 'Endless')
  // They are saved in the new order, and the last one stands first there.
  await expect(await savedTiles(page)).toContainText(['First', 'Second'])
})
