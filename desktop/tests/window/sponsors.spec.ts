import { statSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { linkOf } from './fake-details'
import { fakeEngine } from './fake-engine'
import { launchApp, newProfile } from './launch'
import { pasteLink } from './paste'
import { button, downloadButton, lastDownload, openSettings, panel, saveTo } from './screen'

// The real window, backend and FFmpeg, with a video of three seconds and a stand-in for SponsorBlock.
// More is in tests/engine/sponsors.test.ts.
let app: ElectronApplication
let page: Page
test.beforeEach(async () => {
  const programs = fakeEngine(join(newProfile(), 'engine'), {
    spons_00001: { title: 'Kites' },
    plain_00001: { title: 'Plain' },
  })
  app = await launchApp(newProfile(), [], programs)
  page = await app.firstWindow()
  await saveTo(app, page, newProfile())
  await app.evaluate(({ net }) => {
    const record = globalThis as { asked?: string[]; isDown?: boolean }
    record.asked = []
    net.fetch = (address) => {
      const url = String(address)
      if (!url.startsWith('https://sponsor.ajay.app/')) throw new Error(`Unexpected ${url}`)
      record.asked!.push(url)
      if (record.isDown) return Promise.reject(new Error('offline'))
      const segments = [{ category: 'sponsor', segment: [1.5, 3], videoDuration: 3 }]
      return Promise.resolve(Response.json([{ videoID: 'spons_00001', segments }]))
    }
  })
})
test.afterEach(() => app.close())

const asked = () => app.evaluate(() => (globalThis as { asked?: string[] }).asked ?? [])
const setDown = (isDown: boolean) =>
  app.evaluate((_, isDown) => void Object.assign(globalThis, { isDown }), isDown)
const wish = () => page.getByLabel('Sponsor parts', { exact: true }).getByRole('combobox')

async function wantRemoved() {
  await openSettings(page, 'Saving', 'Sponsor parts')
  await wish().selectOption('Remove')
  await button(page, 'Ask SponsorBlock').click()
  await expect(page.getByText('Uses SponsorBlock data')).toBeVisible()
}

test('asks nobody before the user has read who is asked', async () => {
  await pasteLink(page, linkOf('spons_00001'))
  await expect(downloadButton(page)).toBeVisible()
  await expect(panel(page)).not.toContainText('SponsorBlock')
  await button(page, 'Close').click()

  await openSettings(page, 'Saving', 'Sponsor parts')
  await wish().selectOption('Mark as chapters')
  await expect(page.getByText('the first four characters')).toBeVisible()
  await button(page, 'Leave it off').click()
  await expect(await wish()).toHaveValue('off')
  await expect(page.getByRole('checkbox', { name: 'Own advertising' })).toHaveCount(0)
  expect(await asked()).toEqual([])

  await wantRemoved()
  await expect(page.getByRole('checkbox', { name: 'Own advertising' })).toBeChecked()
  await expect(page.getByRole('checkbox', { name: 'Beginning' })).not.toBeChecked()
  // Once is enough.
  await wish().selectOption('Mark as chapters')
  await expect(await wish()).toHaveValue('mark')
  await expect(button(page, 'Ask SponsorBlock')).toHaveCount(0)
})

test('says what was found, and leaves it out unless the user wants the whole video', async () => {
  await wantRemoved()
  await pasteLink(page, linkOf('spons_00001'))
  await expect(panel(page)).toContainText('SponsorBlock found 1 part, 0:02 (sponsor).')
  await expect(panel(page)).toContainText('A cut can be off by a few seconds.')
  await button(page, 'Save it unchanged').click()
  await expect(panel(page)).toContainText('Nothing changes for this video.')
  await downloadButton(page).click()
  await expect(lastDownload(page)).toContainText('Saved and checked')
  const whole = await sizeOfSaved()

  await pasteLink(page, linkOf('spons_00001'))
  await downloadButton(page).click()
  await expect(lastDownload(page)).toContainText('Saved and checked')
  await expect.poll(sizeOfSaved).toBeLessThan(whole)
  const [first, ...others] = await asked()
  expect(first).not.toContain('spons_00001')
  expect(others).toEqual([])
})

test('saves the whole video when there is no answer, and says so', async () => {
  await wantRemoved()
  await setDown(true)
  await pasteLink(page, linkOf('spons_00001'))
  await expect(panel(page)).toContainText('SponsorBlock cannot be reached.')
  await setDown(false)
  await button(page, 'Ask again').click()
  await expect(panel(page)).toContainText('SponsorBlock found 1 part')
  await pasteLink(page, linkOf('plain_00001'))
  await expect(panel(page)).toContainText('SponsorBlock knows none of the parts that you chose.')
  await setDown(true)
  await downloadButton(page).click()
  await expect(lastDownload(page)).toContainText('so Grabmux saved it whole.')
})

/** Of the newest file in the history. */
const sizeOfSaved = async () => {
  const [saved] = await page.evaluate(() => window.grabmux.getHistory())
  return statSync(saved!.file).size
}
