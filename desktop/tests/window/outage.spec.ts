import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { linkOf } from './fake-details'
import { fakeEngine } from './fake-engine'
import { launchApp, newProfile } from './launch'
import { pasteLink } from './paste'

const ADDRESS = 'https://raw.githubusercontent.com/sharjeelfaiq/grabmux/main/notice.json'
const today = new Date().toISOString().slice(0, 10)
const notice = {
  id: 'window-test',
  site: 'YouTube',
  fails: 'Many videos cannot be read.',
  since: today,
  until: today,
  fixedIn: { windows: null, android: null, engine: null },
  failures: ['extraction'],
}

let app: ElectronApplication
let page: Page
const open = async (programs?: string) => {
  app = await launchApp(newProfile(), [], programs)
  page = await app.firstWindow()
}
test.afterEach(() => app.close())

/** Answers in place of GitHub. Without this, the tests have no internet. */
const publish = (text: string) =>
  app.evaluate(
    ({ session }, [address, text]) => {
      const asked: string[] = []
      Object.assign(globalThis, { asked })
      session.defaultSession.protocol.handle('https', ({ url }) => {
        asked.push(url)
        return url === address ? new Response(text) : new Response('', { status: 503 })
      })
    },
    [ADDRESS, text] as const,
  )
const known = () => page.getByRole('region', { name: 'Known problem' })

test('shows a new notice once at the top and lets the user close it', async () => {
  await open()
  await expect(known()).toHaveCount(0)
  await publish(JSON.stringify({ version: 1, notice }))
  // The question of the start may still be on its way, and a new page then gets its answer.
  await expect(async () => {
    await page.reload()
    await expect(known()).toContainText('Many videos cannot be read.', { timeout: 2000 })
  }).toPass()
  await expect(known()).toContainText('There is no fix yet.')
  await expect(known().getByRole('link')).toHaveCount(0)
  await known().getByRole('button', { name: 'Close' }).click()
  await expect(known()).toHaveCount(0)
  await page.reload()
  await expect(page.getByLabel('YouTube link')).toBeVisible()
  await expect(known()).toHaveCount(0)
})

test('explains a failure with a notice that began after the start', async () => {
  const readError = 'ERROR: [youtube] changed_001: Unable to extract player response'
  await open(fakeEngine(join(newProfile(), 'engine'), { changed_001: { readError } }))
  await publish(JSON.stringify({ version: 1, notice }))
  await pasteLink(page, linkOf('changed_001'))
  const problem = page.getByRole('alert')
  await expect(problem).toContainText('Grabmux could not read this video')
  await expect(problem).toContainText('Known problem with YouTube')
  // Not a second time at the top.
  await expect(known()).toHaveCount(0)
})

test('says nothing when the file is damaged', async () => {
  await open()
  await publish('{ "version": 1, "notice": { "fails": "<b>Press here</b>" } }')
  await page.reload()
  const asked = () => app.evaluate(() => (globalThis as { asked?: string[] }).asked)
  await expect.poll(asked).toContain(ADDRESS)
  await expect(page.getByLabel('YouTube link')).toBeVisible()
  await expect(known()).toHaveCount(0)
})
