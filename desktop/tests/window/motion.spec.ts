import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { linkOf } from './fake-details'
import { fakeEngine, type Behaviour } from './fake-engine'
import { launchApp, newProfile } from './launch'
import { linkField, pasteLink } from './paste'
import { addToQueue, button, closePanel, panel, queueRows, saveTo, videoTitle } from './screen'

// Everything here also works without motion, which the other tests show.
const known: Record<string, Behaviour> = {
  works_00001: { title: 'First video' },
  works_00002: { title: 'Second video' },
  works_00003: { title: 'Third video' },
  later_00001: { title: 'Slow video', readDelayMs: 1500 },
}
let engine: string
let app: ElectronApplication
let page: Page
test.beforeAll(() => void (engine = join(newProfile(), 'engine')))
test.afterEach(() => app.close())

async function open(reducedMotion: 'reduce' | 'no-preference' = 'no-preference') {
  app = await launchApp(newProfile(), [], fakeEngine(engine, known))
  page = await app.firstWindow()
  await page.emulateMedia({ reducedMotion })
  await saveTo(app, page, newProfile())
}
/** So slow that a test can look at a motion and press something during it. */
const slowDown = () =>
  page.evaluate(() => {
    for (const time of ['fade', 'short', 'long']) {
      document.documentElement.style.setProperty(`--motion-${time}`, '20s')
    }
  })
/** The names of what moves now. */
const moving = () =>
  page.evaluate(() =>
    document
      .getAnimations()
      .flatMap((one) => (one instanceof CSSAnimation ? [one.animationName] : [])),
  )
const leaving = () => page.locator('.leaving')

test('opens a panel from its edge, and changes only its content after that', async () => {
  await open()
  await slowDown()
  await pasteLink(page, linkOf('later_00001'))
  await expect(panel(page)).toContainText('Reading the video')
  expect(await moving()).toContain('panel-comes')
  await expect(videoTitle(page)).toHaveText('Slow video')
  expect(await moving()).not.toContain('panel-comes')
  await expect(leaving()).toHaveCount(0)
})

test('is ready for the next step while a closed panel still leaves', async () => {
  await open()
  await pasteLink(page, linkOf('works_00001'))
  await expect(videoTitle(page)).toHaveText('First video')
  await slowDown()
  await closePanel(page)
  await expect(leaving()).toHaveCount(1)
  await expect(panel(page)).toHaveCount(0)
  // The buttons below the picture of the panel can be pressed.
  await button(page, 'Settings').click()
  await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible()
  await expect(leaving()).toHaveCount(1)
  await button(page, 'Done').click()
  await pasteLink(page, linkOf('works_00002'))
  await expect(videoTitle(page)).toHaveText('Second video')
})

test('takes the picture of a closed panel away', async () => {
  await open()
  await pasteLink(page, linkOf('works_00001'))
  await expect(videoTitle(page)).toHaveText('First video')
  await page.keyboard.press('Escape')
  await expect(leaving()).toHaveCount(0)
  await expect(linkField(page)).toBeFocused()
})

test('moves nothing when Windows shall not show animations', async () => {
  await open('reduce')
  await slowDown()
  await pasteLink(page, linkOf('later_00001'))
  await expect(panel(page)).toContainText('Reading the video')
  expect(await moving()).toEqual([])
  await closePanel(page)
  await expect(leaving()).toHaveCount(0)
  await addToQueue(page, 'works_00001')
  await expect(queueRows(page)).toHaveCount(1)
  expect(await moving()).toEqual([])
})
