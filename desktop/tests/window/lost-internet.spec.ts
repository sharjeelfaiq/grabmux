import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { linkOf } from './fake-details'
import { fakeEngine, type Behaviour } from './fake-engine'
import { launchApp, newProfile } from './launch'
import { pasteLink } from './paste'
import { downloadButton, openPart, queueRows, savedTiles, saveTo } from './screen'

// The real window and backend. Only yt-dlp is replaced, and other sites answer when the test says so.
const lost =
  'ERROR: [download] Got error: [Errno 11001] getaddrinfo failed. Giving up after 3 retries'
const known = (download?: Behaviour['download']): Record<string, Behaviour> => ({
  works_00001: { title: 'Kites', ...(download && { download }) },
})
let engine: string
let app: ElectronApplication
let page: Page

test.beforeEach(async () => {
  engine = join(newProfile(), 'engine')
  app = await launchApp(newProfile(), [], fakeEngine(engine, known({ error: lost })))
  page = await app.firstWindow()
  await saveTo(app, page, newProfile())
})
test.afterEach(() => app.close())

test('waits for the internet, and goes on by itself when the PC wakes up', async () => {
  await pasteLink(page, linkOf('works_00001'))
  await downloadButton(page).click()
  await openPart(page, 'Downloading')
  await expect(
    page.getByText(/^The internet connection was lost\. The downloads go on/),
  ).toBeVisible()
  await expect(queueRows(page)).toHaveCount(1)
  await expect(page.getByRole('alert')).toHaveCount(0)

  fakeEngine(engine, known())
  await app.evaluate(({ powerMonitor, session }) => {
    session.defaultSession.protocol.handle('https', () => new Response(null, { status: 204 }))
    powerMonitor.emit('resume')
  })
  await expect(page.getByText(/^The internet connection was lost/)).toHaveCount(0)
  await openPart(page, 'Saved')
  await expect(await savedTiles(page)).toHaveCount(1)
})
