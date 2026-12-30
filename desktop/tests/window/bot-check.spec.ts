import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import type { GrabmuxApi } from '../../../shared/src/api'
import { linkOf } from './fake-details'
import { fakeEngine, sampleText } from './fake-engine'
import { listen } from './heard'
import { launchApp, newProfile } from './launch'
import { pasteLink } from './paste'
import {
  button,
  closePanel,
  downloadButton,
  savedTiles,
  saveTo,
  queueButton,
  openPart,
  problemOf,
} from './screen'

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

const problem = () => problemOf(page)
const asked = () => readFileSync(join(engine, 'calls.txt'), 'utf8').trim().split('\n')

test('says what can be done after the bot check, and warns before the next request', async () => {
  await pasteLink(page, linkOf('blocked_001'))
  for (const text of [
    'not a bot',
    'pass after a while',
    'hotspot of your phone',
    'uses mobile data',
  ]) {
    await expect(problem()).toContainText(text)
  }
  await expect(problem()).toContainText('not sure to help')
  await button(page, 'Other things to try').click()
  await expect(problem()).toContainText('VPN')
  await expect(problem()).toContainText('spare one')
  await expect(problem()).not.toContainText('has not asked')
  await expect(button(page, 'Use a YouTube sign-in')).toBeVisible()
  await expect(button(page, 'Try again')).toBeVisible()

  await pasteLink(page, linkOf('works_00001'))
  await expect(problem()).toContainText('Grabmux has not asked YouTube again since then')
  await app.close()
  await open()
  await pasteLink(page, linkOf('works_00001'))
  await expect(problem()).toContainText('Grabmux has not asked YouTube again since then')
  await button(page, 'Other things to try').click()
  await expect(button(page, 'Use a YouTube sign-in')).toBeVisible()
  expect(asked()).toEqual(['read blocked_001'])

  await button(page, 'Try again').click()
  await expect(downloadButton(page)).toBeEnabled()
  expect(asked()).toEqual(['read blocked_001', 'read works_00001'])
  // YouTube has answered, so the next video needs no question.
  await pasteLink(page, linkOf('works_00002'))
  await expect(downloadButton(page)).toBeEnabled()
})

test('starts the queue after a bot check only when the user wants to try it', async () => {
  await pasteLink(page, linkOf('works_00001'))
  await queueButton(page).click()
  const links = [linkOf('works_00002'), linkOf('blocked_001')]
  await page.evaluate(
    (links) => (window as unknown as { grabmux: GrabmuxApi }).grabmux.addLinksToQueue({ links }),
    links,
  )
  await pasteLink(page, linkOf('blocked_001'))
  await expect(button(page, 'Try again')).toBeVisible()
  await closePanel(page)

  await button(page, 'Start all').click()
  await expect(problem()).toContainText('Grabmux has not asked YouTube again since then')
  await expect(problem()).toContainText('The queue stopped')
  await expect(await savedTiles(page)).toHaveCount(0)
  const before = ['read works_00001', 'read blocked_001']
  expect(asked()).toEqual(before)

  await openPart(page, 'Downloading')
  await problem().getByRole('button', { name: 'Try again' }).click()
  await expect(await savedTiles(page)).toHaveCount(2)
  await openPart(page, 'Downloading')
  // The check came back, and the queue stopped by itself. The first video was not read twice.
  await expect(problem()).toContainText('The queue stopped')
  await expect(problem()).not.toContainText('has not asked')
  expect(asked()).toEqual([...before, 'read works_00002', 'read blocked_001'])
})

test('keeps the video and reminds of it, without asking YouTube anything', async () => {
  await pasteLink(page, linkOf('blocked_001'))
  await button(page, 'Keep it and remind me later').click()
  await expect(problem()).toHaveCount(0)
  const reminder = page.getByRole('region', { name: /^Grabmux reminds you / })
  await expect(reminder).toContainText('1 video from YouTube waits in the queue')
  await expect(reminder).toContainText('YouTube is not asked before you want it')
  await expect(page.getByRole('list', { name: 'Videos in the queue' })).toContainText('blocked_001')

  await app.close()
  // Some hours later.
  const database = new DatabaseSync(join(profile, 'grabmux.db'))
  const saved = database.prepare("SELECT value FROM settings WHERE key = 'botChecks'").get()
  const checks = JSON.parse(String(saved?.['value'])) as { youtube: { remindAt: number } }
  checks.youtube.remindAt = Date.now() - 1000
  database
    .prepare("UPDATE settings SET value = ? WHERE key = 'botChecks'")
    .run(JSON.stringify(checks))
  database.close()
  await open()
  const heard = await listen(page)
  await openPart(page, 'Downloading')
  const due = page.getByRole('region', { name: 'Try 1 video from YouTube again?' })
  await expect(due.getByRole('button', { name: 'Remind me later' })).toBeVisible()
  await expect(due.getByRole('button', { name: 'Not now' })).toBeVisible()
  expect(asked()).toEqual(['read blocked_001'])

  // It became due while Grabmux was closed.
  await expect.poll(heard, { timeout: 20_000 }).toEqual(['needs_you'])

  await due.getByRole('button', { name: 'Try again' }).click()
  // YouTube refuses again, so the queue stops and offers the reminder once more.
  await expect(problem()).toContainText('The queue stopped')
  expect(asked()).toEqual(['read blocked_001', 'read blocked_001'])
  await problem().getByRole('button', { name: 'Remind me later' }).click()
  await expect(problem()).toContainText('Grabmux reminds you')
  await expect(problem().getByRole('button', { name: 'Remind me later' })).toHaveCount(0)
  await expect(page.getByRole('list', { name: 'Videos in the queue' })).toContainText('blocked_001')
})
