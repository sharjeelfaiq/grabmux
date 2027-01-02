import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Locator, type Page } from '@playwright/test'
import { fakeEngine, type Behaviour } from './fake-engine'
import { launchApp, newProfile } from './launch'
import { linkOf } from './fake-details'
import { pasteLink } from './paste'
import { button, download, lastDownload, openPart, panel, saveTo } from './screen'

// The small answers to a press (GM-631 to GM-636). Everything else in the tests goes without motion.
const videos: Record<string, Behaviour> = {
  works_00001: { title: 'First video' },
  works_00002: { title: 'Second video' },
}
let app: ElectronApplication
let page: Page
test.beforeEach(async () => {
  app = await launchApp(newProfile(), [], fakeEngine(join(newProfile(), 'engine'), videos))
  page = await app.firstWindow()
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await saveTo(app, page, newProfile())
})
test.afterEach(() => app.close())

/** So slow that a test can look at a motion and press something during it. */
const slowDown = () =>
  page.evaluate(() => {
    for (const time of ['press', 'fade', 'short', 'long'])
      document.documentElement.style.setProperty(`--motion-${time}`, '20s')
  })
/** Ends what moves now. */
const arrive = () => page.evaluate(() => document.getAnimations().forEach((one) => one.finish()))
const save = async (...ids: string[]) => {
  for (const id of ids) {
    await download(page, id)
    await expect(lastDownload(page)).toContainText('Saved and checked')
    await button(page, 'Close').click()
  }
  await openPart(page, 'Saved')
}
/** What of it changes softly now, and its names of movements. */
const moving = (part: Locator) =>
  part.evaluate((one) =>
    one
      .getAnimations()
      .map((move) =>
        move instanceof CSSTransition
          ? move.transitionProperty
          : move instanceof CSSAnimation
            ? move.animationName
            : move.id,
      )
      .sort(),
  )
const choose = (title: string) => page.getByRole('checkbox', { name: `Choose: ${title} video` })
const signs = (title: string) => choose(title).locator('.grows')

test('lets the tick on a chosen picture grow in once, and fade when it goes', async () => {
  await save('works_00001', 'works_00002')
  await slowDown()
  await button(page, 'Watch: First video').click({ modifiers: ['Control'] })
  // Also with the first one, which brings the signs of all.
  await expect.poll(() => moving(signs('First').last())).toEqual(['opacity', 'scale'])
  expect(await moving(signs('Second').last())).toEqual([])
  await page.keyboard.press('Control+a')
  await expect.poll(() => moving(signs('Second').last())).toEqual(['opacity', 'scale'])
  // It counts while it still moves, and five quick presses end at the right state.
  await choose('Second').evaluate((part: HTMLElement) => {
    for (let i = 0; i < 5; i++) part.click()
  })
  await expect(choose('Second')).not.toBeChecked()
  await arrive()
  await expect(signs('Second').last()).toHaveCSS('opacity', '0')
  await expect(signs('First').last()).toHaveCSS('scale', 'none')
})

test('lets the sign of a choice grow in, and has it there at once without motion', async () => {
  await pasteLink(page, linkOf('works_00001'))
  const rows = panel(page).getByRole('radiogroup', { name: 'Resolution' }).locator('label')
  const sign = (at: number) => rows.nth(at).locator('.grows')
  // What is chosen from the start stands still.
  await expect(rows.nth(0).getByRole('radio')).toBeChecked()
  await arrive()
  await slowDown()
  await rows.nth(1).click()
  await expect.poll(() => moving(sign(1))).toEqual(['opacity', 'scale'])
  expect(await moving(sign(0))).toContain('opacity')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await rows.nth(0).click()
  await expect(sign(0)).toHaveCSS('scale', 'none')
  expect([...(await moving(sign(0))), ...(await moving(sign(1)))]).toEqual([])
})
