import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import type { GrabmuxApi } from '../../../shared/src/api'
import { linkOf } from './fake-details'
import { fakeEngine, sampleText } from './fake-engine'
import { launchApp, newProfile } from './launch'
import { pasteLink } from './paste'
import { button, closePanel, downloadButton, savedTiles, saveTo } from './screen'

// The real window and backend. Only yt-dlp is replaced, so YouTube is never contacted.
let app: ElectronApplication
let page: Page
let engine: string
let programs: string
let profile: string
const open = async () => {
  app = await launchApp(profile, [], programs)
  page = await app.firstWindow()
}
test.beforeEach(async () => {
  engine = join(newProfile(), 'engine')
  profile = newProfile()
  programs = fakeEngine(engine, {
    blocked_001: { readError: sampleText('bot-check.txt') },
    works_00001: { title: 'First video' },
    works_00002: { title: 'Second video' },
  })
  await open()
  await saveTo(app, page, newProfile())
})
test.afterEach(() => app.close())

const problem = () => page.getByRole('alert')
const asked = () => readFileSync(join(engine, 'calls.txt'), 'utf8').trim().split('\n')

test('says what can be done after the bot check, and warns before the next request', async () => {
  await pasteLink(page, linkOf('blocked_001'))
  for (const text of ['hotspot of your phone', 'uses mobile data', 'spare one', 'sure to help']) {
    await expect(problem()).toContainText(text)
  }
  await expect(problem()).not.toContainText('has not asked')
  await expect(button(page, 'Use a YouTube sign-in')).toBeVisible()
  await expect(button(page, 'Try anyway')).toBeVisible()

  await pasteLink(page, linkOf('works_00001'))
  await expect(problem()).toContainText('Grabmux has not asked YouTube again since then')
  await app.close()
  await open()
  await pasteLink(page, linkOf('works_00001'))
  await expect(problem()).toContainText('Grabmux has not asked YouTube again since then')
  await expect(button(page, 'Use a YouTube sign-in')).toBeVisible()
  expect(asked()).toEqual(['read blocked_001'])

  await button(page, 'Try anyway').click()
  await expect(downloadButton(page)).toBeEnabled()
  expect(asked()).toEqual(['read blocked_001', 'read works_00001'])
  // YouTube has answered, so the next video needs no question.
  await pasteLink(page, linkOf('works_00002'))
  await expect(downloadButton(page)).toBeEnabled()
})

test('starts the queue after a bot check only when the user wants to try it', async () => {
  await pasteLink(page, linkOf('works_00001'))
  await button(page, 'Add to queue').click()
  const links = [linkOf('works_00002'), linkOf('blocked_001')]
  await page.evaluate(
    (links) => (window as unknown as { grabmux: GrabmuxApi }).grabmux.addLinksToQueue({ links }),
    links,
  )
  await pasteLink(page, linkOf('blocked_001'))
  await expect(button(page, 'Try anyway')).toBeVisible()
  await closePanel(page)

  await button(page, 'Start queue').click()
  await expect(problem()).toContainText('Grabmux has not asked YouTube again since then')
  await expect(problem()).toContainText('The queue stopped')
  await expect(savedTiles(page)).toHaveCount(0)
  const before = ['read works_00001', 'read blocked_001']
  expect(asked()).toEqual(before)

  await problem().getByRole('button', { name: 'Try anyway' }).click()
  await expect(savedTiles(page)).toHaveCount(2)
  // The check came back, and the queue stopped by itself. The first video was not read twice.
  await expect(problem()).toContainText('The queue stopped')
  await expect(problem()).not.toContainText('has not asked')
  expect(asked()).toEqual([...before, 'read works_00002', 'read blocked_001'])
})
