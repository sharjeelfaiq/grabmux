import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { linkOf } from './fake-details'
import { fakeEngine } from './fake-engine'
import { launchApp, newProfile } from './launch'
import { linkField } from './paste'

// The real window and backend. Only yt-dlp and the clipboard are replaced.
let app: ElectronApplication
let page: Page
test.beforeEach(async () => {
  const programs = fakeEngine(join(newProfile(), 'engine'), {
    works_00001: { title: 'First video' },
    works_00002: { title: 'Second video' },
  })
  app = await launchApp(newProfile(), [], programs)
  page = await app.firstWindow()
  await copy('')
})
test.afterEach(() => app.close())

const copy = (text: string) =>
  app.evaluate(({ clipboard }, text) => {
    clipboard.readText = () => Promise.resolve(text)
  }, text)
/** The user clicks on the window of Grabmux. */
const comeToFront = () => page.evaluate(() => void window.dispatchEvent(new Event('focus')))
const title = () => page.getByRole('region', { name: 'Video' }).getByRole('heading')
const hint = () => page.getByText('This is the link that you copied.')
const openPage = (name: string) =>
  page.getByRole('navigation').getByRole('button', { name }).click()

test('fills in a copied video link once the notice is confirmed, and only once', async () => {
  await copy(linkOf('works_00001'))
  await comeToFront()
  await expect(linkField(page)).toHaveValue('')
  await page.getByRole('button', { name: 'I understand' }).click()
  await expect(title()).toHaveText('First video')
  await expect(hint()).toBeVisible()
  await expect(page.getByRole('progressbar')).toHaveCount(0)

  // An open video is never replaced.
  await copy(linkOf('works_00002'))
  await comeToFront()
  await expect(title()).toHaveText('First video')
  await linkField(page).fill('')
  await expect(hint()).toHaveCount(0)

  // Nor is something that is being typed.
  await linkField(page).fill('https://you')
  await comeToFront()
  await expect(linkField(page)).toHaveValue('https://you')
  await linkField(page).fill('')
  await comeToFront()
  await expect(title()).toHaveText('Second video')
  await linkField(page).fill('')
  await comeToFront()
  await expect(linkField(page)).toHaveValue('')
})

test('tells about a link at once only when the user wants that', async () => {
  await page.getByRole('button', { name: 'I understand' }).click()
  await openPage('Settings')
  await page.getByRole('radio', { name: 'Also tell me at once' }).click()
  await app.evaluate(({ BrowserWindow }) => {
    BrowserWindow.getAllWindows()[0]!.isFocused = () => false
  })
  const shown = () =>
    app.evaluate(() =>
      (
        globalThis as unknown as { shownNotifications: Electron.Notification[] }
      ).shownNotifications.map(({ title }) => title),
    )
  await copy('a password')
  await page.waitForTimeout(1500)
  expect(await shown()).toEqual([])
  await copy(linkOf('works_00001'))
  await expect.poll(shown).toEqual(['You copied a video link'])
  await app.evaluate(() => {
    const [notification] = (
      globalThis as unknown as { shownNotifications: Electron.Notification[] }
    ).shownNotifications
    notification!.emit('click')
  })
  await expect(title()).toHaveText('First video')

  await openPage('Settings')
  await page
    .getByRole('radiogroup', { name: 'Copied links' })
    .getByRole('radio', { name: 'Off' })
    .click()
  await copy(linkOf('works_00002'))
  await page.waitForTimeout(1500)
  expect(await shown()).toHaveLength(1)
  await openPage('Download')
  await linkField(page).fill('')
  await comeToFront()
  await expect(linkField(page)).toHaveValue('')
})
