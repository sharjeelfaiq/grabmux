import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import errors from '../samples/errors.json' with { type: 'json' }
import { linkOf } from './fake-details'
import { fakeEngine } from './fake-engine'
import { launchApp, newProfile } from './launch'
import { pasteLink } from './paste'
import { panel } from './screen'

// The real window and backend. Only yt-dlp is replaced.
let app: ElectronApplication
let page: Page
test.beforeAll(async () => {
  const fully = errors.find(({ output }) => output.includes('only images are available'))!
  const programs = fakeEngine(join(newProfile(), 'engine'), {
    fully_00001: { readError: fully.output },
    partly_0001: { protectedFrom: 1440 },
    normal_0001: {},
  })
  app = await launchApp(newProfile(), [], programs)
  page = await app.firstWindow()
})
test.afterAll(() => app.close())

const note = () => page.getByText('Some versions of this video are copy-protected.')
const best = () => panel(page).getByRole('radio', { name: /^Best,/ })

test('explains a video that is protected completely', async () => {
  await pasteLink(page, linkOf('fully_00001'))
  const problem = page.getByRole('alert')
  await expect(problem).toContainText('This video is copy-protected')
  await expect(problem).toContainText('Grabmux does not save protected videos.')
  await expect(page.getByRole('button', { name: /again/ })).toHaveCount(0)
  await page.getByRole('button', { name: 'Use another link' }).click()
})

test('offers only the unprotected qualities, and says so', async () => {
  await pasteLink(page, linkOf('partly_0001'))
  await expect(note()).toBeVisible()
  await expect(best()).toHaveAccessibleName(/1080p/)
  const tiles = panel(page).getByRole('radiogroup', { name: 'Resolution' }).locator('label')
  await expect(tiles).toHaveText([/^Best.*1080p/, /^720p/, /^360p/, /^Plays anywhere/])
})

test('says nothing about protection for other videos', async () => {
  await pasteLink(page, linkOf('normal_0001'))
  await expect(best()).toHaveAccessibleName(/2160p/)
  await expect(note()).toHaveCount(0)
})
