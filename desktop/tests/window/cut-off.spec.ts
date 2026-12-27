import { readdirSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { linkOf } from './fake-details'
import { fakeEngine, type Behaviour } from './fake-engine'
import { launchApp, newProfile } from './launch'
import { pasteLink } from './paste'
import { addToQueue, download, openPart, queueRows, savedTiles, saveTo } from './screen'

// The real window and backend. Only yt-dlp is replaced, and Grabmux is ended by force.
const known = (download?: Behaviour['download']): Record<string, Behaviour> => ({
  works_00001: { title: 'Kites', ...(download && { download }) },
  works_00002: { title: 'Boats' },
  works_00003: { title: 'Trains' },
})
let engine: string
let profile: string
let folder: string
let app: ElectronApplication
let page: Page

async function open(programs: string) {
  app = await launchApp(profile, [], programs)
  page = await app.firstWindow()
}
test.beforeEach(async () => {
  engine = join(newProfile(), 'engine')
  profile = newProfile()
  folder = newProfile()
  await open(fakeEngine(engine, known('hang')))
  await saveTo(app, page, folder)
})
test.afterEach(() => app.close())

const notice = () => page.getByRole('region', { name: 'Stopped downloads' })
const files = () =>
  readdirSync(folder)
    .filter((name) => !name.startsWith('.'))
    .sort()

/** The first piece of the video is there. The folder alone comes a moment before Grabmux takes note of it. */
const hasBegun = () =>
  // For a moment, there is also the file with which Grabmux tries whether it can save here.
  readdirSync(folder, { encoding: 'utf8', recursive: true }).some((name) => name.endsWith('.part'))

/** As from the Task Manager. */
async function kill() {
  const id = await app.evaluate(() => process.pid)
  const closed = app.waitForEvent('close')
  process.kill(id, 'SIGKILL')
  await closed
}

test('says that it was stopped, and saves everything after one press', async () => {
  await download(page, 'works_00001')
  await expect.poll(hasBegun).toBe(true)
  await addToQueue(page, 'works_00002')
  await kill()

  await open(fakeEngine(engine, known()))
  await expect(notice()).toContainText(/Grabmux was stopped today at/)
  expect(files()).toEqual([])
  await openPart(page, 'Downloading')
  await expect(notice()).toHaveCount(1)
  await notice().getByRole('button', { name: 'Continue all' }).click()
  await expect(notice()).toHaveCount(0)
  await expect.poll(files, { timeout: 20_000 }).toHaveLength(2)
  await openPart(page, 'Saved')
  await expect(await savedTiles(page)).toHaveCount(2)
  await openPart(page, 'Downloading')
  await expect(queueRows(page)).toHaveCount(0)
})

test('leaves everything as it is when the user says no', async () => {
  await download(page, 'works_00001')
  await expect.poll(hasBegun).toBe(true)
  await kill()
  await open(fakeEngine(engine, known()))
  await notice().getByRole('button', { name: 'Not now' }).click()
  await expect(notice()).toHaveCount(0)
  await openPart(page, 'Downloading')
  await page.getByRole('button', { name: /Unfinished downloads/ }).click()
  await expect(page.getByText('Kites')).toBeVisible()
  // The next start has nothing to say either.
  await app.close()
  await open(fakeEngine(engine, known()))
  await pasteLink(page, linkOf('works_00003'))
  await expect(notice()).toHaveCount(0)
})
