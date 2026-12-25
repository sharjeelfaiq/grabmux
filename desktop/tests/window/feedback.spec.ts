import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { REPORT_PAGE } from '../../../shared/src/app-info'
import { reportWords } from '../../../shared/src/reports'
import { linkOf } from './fake-details'
import { fakeEngine } from './fake-engine'
import { launchApp, newProfile } from './launch'
import { pasteLink } from './paste'

const FORM = 'https://github.com/sharjeelfaiq/grabmux/issues/new?template=feedback.yml'

let app: ElectronApplication
let page: Page
test.beforeEach(async () => {
  const programs = fakeEngine(join(newProfile(), 'engine'), {
    strange_001: { readError: 'ERROR: [youtube] strange_001: something new' },
  })
  app = await launchApp(newProfile(), [], programs)
  page = await app.firstWindow()
  // No browser may open during the tests.
  await app.evaluate(({ shell }) => {
    const opened: string[] = []
    Object.assign(globalThis, { opened })
    shell.openExternal = (address) => {
      opened.push(address)
      return Promise.resolve()
    }
  })
})
test.afterEach(() => app.close())

const opened = () => app.evaluate(() => (globalThis as { opened?: string[] }).opened)
const feedback = () => page.getByRole('button', { name: reportWords.github })

test('opens the form from Settings and says what to know first', async () => {
  await page.getByRole('navigation').getByRole('button', { name: 'Settings' }).click()
  await expect(page.getByRole('main')).toContainText(reportWords.inSettings)
  await feedback().click()
  await expect.poll(opened).toEqual([FORM])
})

test('offers the form beside the log of a failure, without any data in the address', async () => {
  await pasteLink(page, linkOf('strange_001'))
  const problem = page.getByRole('alert')
  await expect(problem.getByRole('button', { name: 'Copy log' })).toBeVisible()
  await expect(problem).toContainText(reportWords.besideLog)
  await feedback().click()
  await expect.poll(opened).toEqual([FORM])
})

test('opens the help and the website, without any data in the address', async () => {
  await page.getByRole('navigation').getByRole('button', { name: 'Settings' }).click()
  await page.getByRole('button', { name: 'Open the help' }).click()
  await page.getByRole('button', { name: 'About and licences' }).click()
  await page.getByRole('button', { name: 'Open the website' }).click()
  await expect.poll(opened).toEqual(['https://grabmux.app/help', 'https://grabmux.app'])
})

test('says when the browser cannot be opened', async () => {
  await app.evaluate(({ shell }) => {
    shell.openExternal = () => Promise.reject(new Error('no browser'))
  })
  await page.getByRole('navigation').getByRole('button', { name: 'Settings' }).click()
  await feedback().click()
  await expect(page.getByRole('alert')).toHaveText('Windows could not open your browser.')
})

test('offers the form without an account first, and only when there is one', async () => {
  await page.getByRole('navigation').getByRole('button', { name: 'Settings' }).click()
  await expect(feedback()).toBeVisible()
  const report = page.getByRole('button', { name: 'Report a problem' })
  await expect(report).toHaveCount(REPORT_PAGE ? 1 : 0)
  if (!REPORT_PAGE) return
  await report.click()
  await expect.poll(opened).toEqual([REPORT_PAGE])
})
