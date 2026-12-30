import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { fakeEngine } from './fake-engine'
import { launchApp, newProfile } from './launch'
import { button, download, savedTiles, saveTo } from './screen'

// The line for the place in a video or a sound. The sample video is only three seconds long.
let app: ElectronApplication
let page: Page

test.beforeEach(async () => {
  app = await launchApp(
    newProfile(),
    [],
    fakeEngine(join(newProfile(), 'engine'), { works_00001: { title: 'Kites' } }),
  )
  page = await app.firstWindow()
  await saveTo(app, page, newProfile())
  await download(page, 'works_00001')
  await expect(await savedTiles(page)).toHaveCount(1)
  await button(page, 'Watch: Kites').click()
  await expect.poll(length).toBeGreaterThan(1)
  await page.keyboard.press(' ')
})
test.afterEach(() => app.close())

const line = () => page.getByRole('slider', { name: 'Position' })
const length = async () => Number(await line().getAttribute('max'))
const at = async () => Number(await line().inputValue())
const pointed = () => page.locator('[data-pointed]')
const place = async (share: number) => {
  const { x, y, width, height } = (await line().boundingBox())!
  return [x + 2 + (width - 4) * share, y + height / 2] as const
}

test('says the time below the mouse, and goes there with a press', async () => {
  const all = await length()
  expect((await line().boundingBox())!.height).toBe(40)
  await expect(pointed()).toHaveCount(0)
  await page.mouse.move(...(await place(0.5)))
  await expect(pointed()).toHaveText(/^0:0[12]$/)
  // It only says it.
  const before = await at()
  await page.mouse.move(...(await place(0.9)))
  expect(await at()).toBe(before)
  // At its upper edge, 18 above the middle, a press counts too.
  const [x, y] = await place(0.5)
  await page.mouse.click(x, y - 18)
  await expect.poll(at).toBeCloseTo(all / 2, 1)

  await page.mouse.down()
  await page.mouse.move(...(await place(0.25)), { steps: 5 })
  await expect.poll(at).toBeCloseTo(all / 4, 1)
  await page.mouse.up()
  await page.mouse.move(x, y - 200)
  await expect(pointed()).toHaveCount(0)
})

test('keeps the time inside the window at both ends', async () => {
  await app.evaluate(({ BrowserWindow }) =>
    BrowserWindow.getAllWindows()[0]!.setContentSize(640, 480),
  )
  await page.waitForFunction(() => innerWidth <= 640)
  const lineBox = (await line().boundingBox())!
  for (const share of [0, 1]) {
    await page.mouse.move(...(await place(share)))
    const { x, y, width, height } = (await pointed().boundingBox())!
    expect(x).toBeGreaterThanOrEqual(lineBox.x)
    expect(x + width).toBeLessThanOrEqual(lineBox.x + lineBox.width)
    expect(y + height).toBeLessThanOrEqual(lineBox.y)
  }
})

test('can be moved with the keys', async () => {
  const all = await length()
  await line().focus()
  await page.keyboard.press('End')
  await expect.poll(at).toBeCloseTo(all, 1)
  await page.keyboard.press('Home')
  await expect.poll(at).toBe(0)
  await expect(line()).toHaveAttribute('aria-valuetext', /^0:00 of 0:0\d$/)
})

test('is one line with a gap at the handle, also in a contrast theme', async () => {
  const parts = () =>
    line().evaluate((line) => {
      const [played, rest] = [...line.parentElement!.children].map((part) => ({
        ...{
          colour: getComputedStyle(part).backgroundColor,
          ...part.getBoundingClientRect().toJSON(),
        },
      }))
      return { played, rest }
    })
  const [x, y] = await place(0.5)
  await page.mouse.click(x, y)
  await expect
    .poll(async () => {
      const { played, rest } = await parts()
      return [played.height, rest.height, Math.round(rest.left - played.right)]
    })
    // 4 before the handle, the handle, and 4 behind it.
    .toEqual([6, 6, 12])
  for (const share of [0, 1]) {
    await page.keyboard.press(share ? 'End' : 'Home')
    const { played, rest } = await parts()
    expect(played.width).toBeGreaterThanOrEqual(0)
    expect(rest.width).toBeGreaterThanOrEqual(0)
  }
  await page.emulateMedia({ forcedColors: 'active' })
  await page.mouse.click(x, y)
  const { played, rest } = await parts()
  expect(played.colour).not.toBe(rest.colour)
})
