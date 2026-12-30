import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Locator, type Page } from '@playwright/test'
import { linkOf } from './fake-details'
import { fakeEngine } from './fake-engine'
import { launchApp, newProfile } from './launch'
import { linkField, pasteLink } from './paste'
import {
  button,
  closePanel,
  downloadButton,
  leaveOptions,
  openOption,
  openSettings,
  panel,
  saveFolder,
  saveTo,
  videoTitle,
} from './screen'

// The panel in which a video is chosen: what is in view, what keeps its place, and what closes it.
let app: ElectronApplication
let page: Page

test.beforeEach(async () => {
  const videos = {
    works_00001: { title: 'Kites' },
    later_00001: { title: 'Boats', readDelayMs: 2500 },
  }
  app = await launchApp(newProfile(), [], fakeEngine(join(newProfile(), 'engine'), videos))
  page = await app.firstWindow()
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await saveTo(app, page, newProfile())
  await setSize(1280, 800)
})
test.afterEach(() => app.close())

const setSize = async (width: number, height: number) => {
  await app.evaluate(
    ({ BrowserWindow }, [width, height]) =>
      BrowserWindow.getAllWindows()[0]!.setContentSize(width!, height!),
    [width, height],
  )
  await expect.poll(() => page.evaluate(() => [innerWidth, innerHeight])).toEqual([width, height])
}
const qualities = () => panel(page).getByRole('radiogroup', { name: 'Resolution' })
/** What is there before the answer and after it. Only the answer says how many qualities stand above Options. */
const places = () =>
  panel(page).evaluate((panel) => {
    const block = panel.querySelector('.rows')
    const large = [...panel.querySelectorAll('footer button')].find((one) =>
      /^(Save now|Download)/.test(one.textContent),
    )
    const folder = panel.querySelector('footer [role=group]')
    const parts = {
      ...{ title: panel.querySelector('h2'), row: block!.firstElementChild, block },
      ...{ large, folder, close: panel.querySelector('[aria-label=Close]') },
    }
    return Object.fromEntries(
      Object.entries(parts).map(([name, part]) => {
        const { left, top } = part!.getBoundingClientRect()
        return [name, [Math.round(left), Math.round(top)]]
      }),
    )
  })
/** On the page beside the panel. */
const pressBeside = () => page.mouse.click(200, 400)

test('keeps everything in its place when the answer comes', async () => {
  await pasteLink(page, linkOf('later_00001'))
  await expect(panel(page)).toContainText("Reading the video's details")
  // It says what happens once, and the quiet shapes are not read out.
  await expect(panel(page).getByRole('status')).toHaveCount(1)
  await expect(panel(page).getByRole('radio')).toHaveCount(0)
  const before = await places()
  await expect(videoTitle(page)).toHaveText('Boats')
  expect(await places()).toEqual(before)
})

test('shows four qualities, the folder and the button at first use', async () => {
  await pasteLink(page, linkOf('works_00001'))
  const rows = qualities().getByRole('listitem').or(qualities().locator('label'))
  for (const at of [0, 1, 2, 3]) await expect(rows.nth(at)).toBeInViewport({ ratio: 1 })
  const heights = await rows.evaluateAll((all) => all.map((one) => one.clientHeight))
  expect(heights.slice(0, 4)).toEqual([48, 48, 48, 48])
  await expect(downloadButton(page)).toBeInViewport({ ratio: 1 })
  await expect(saveFolder(page)).toBeInViewport({ ratio: 1 })
  // The page below says it too, but not at the same time.
  const permission = page.getByText('Download only videos you own')
  await expect(permission.filter({ visible: true })).toHaveCount(1)
  await closePanel(page)
  await expect(permission.filter({ visible: true })).toHaveCount(1)
})

test('begins below the title bar and scrolls below the picture', async () => {
  await setSize(1280, 560)
  await pasteLink(page, linkOf('works_00001'))
  await expect(videoTitle(page)).toHaveText('Kites')
  const box = (await panel(page).boundingBox())!
  expect([box.y, box.y + box.height, box.x + box.width]).toEqual([48, 560, 1280])
  const title = await videoTitle(page).boundingBox()
  await panel(page)
    .getByRole('button', { name: /^Options/ })
    .scrollIntoViewIfNeeded()
  expect(await videoTitle(page).boundingBox()).toEqual(title)
  await expect(downloadButton(page)).toBeInViewport({ ratio: 1 })
})

test('closes with a press beside it, but not with one that began inside', async () => {
  await pasteLink(page, linkOf('works_00001'))
  await expect(videoTitle(page)).toHaveText('Kites')
  const { x, y } = (await videoTitle(page).boundingBox())!
  await page.mouse.move(x + 5, y + 5)
  await page.mouse.down()
  await page.mouse.move(200, 400)
  await page.mouse.up()
  await expect(videoTitle(page)).toHaveText('Kites')
  await pressBeside()
  await expect(panel(page)).toHaveCount(0)
  await expect(linkField(page)).toHaveValue('')
})

test('keeps a typed word when somebody presses beside it', async () => {
  await pasteLink(page, linkOf('works_00001'))
  await openOption(page, 'Name')
  const name = panel(page).getByRole('textbox', { name: 'Name' })
  await name.fill('My kites')
  await pressBeside()
  await expect(name).toHaveValue('My kites')
  // Another panel has forgotten it.
  await leaveOptions(page)
  await closePanel(page)
  await pasteLink(page, linkOf('works_00001'))
  await expect(videoTitle(page)).toBeVisible()
  await pressBeside()
  await expect(panel(page)).toHaveCount(0)
})

test('gives both times of a part the width of the row below them', async () => {
  await pasteLink(page, linkOf('works_00001'))
  await openOption(page, 'Only a part')
  const right = (part: Locator) => part.evaluate((one) => one.getBoundingClientRect().right)
  const end = panel(page).getByRole('textbox', { name: 'End' })
  expect(await right(end)).toBe(await right(panel(page).locator('.rows')))
})

test('leaves the page where it is when a page becomes long', async () => {
  await button(page, 'I understand').click()
  const left = () =>
    page
      .getByRole('navigation', { name: 'Settings' })
      .evaluate((one) => one.getBoundingClientRect().left)
  const isLong = () => page.locator('main').evaluate((one) => one.scrollHeight > one.clientHeight)
  await openSettings(page, 'Saving')
  await setSize(1280, 1000)
  const seen = new Map<boolean, number>()
  for (const group of ['Saving', 'Internet', 'App', 'Lists', 'Help'] as const) {
    await openSettings(page, group)
    seen.set(await isLong(), await left())
  }
  await setSize(1280, 500)
  seen.set(await isLong(), await left())
  expect(seen.size).toBe(2)
  expect(seen.get(true)).toBe(seen.get(false))
})
