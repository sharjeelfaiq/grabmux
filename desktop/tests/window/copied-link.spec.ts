import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { linkOf } from './fake-details'
import { fakeEngine } from './fake-engine'
import { launchApp, newProfile } from './launch'
import { linkField } from './paste'
import { closePanel, goHome, openSettings, videoTitle } from './screen'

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
const hint = () => page.getByText('This is the link that you copied.')

test('fills in a copied video link once the notice is confirmed, and only once', async () => {
  await copy(linkOf('works_00001'))
  await comeToFront()
  await expect(linkField(page)).toHaveValue('')
  await page.getByRole('button', { name: 'I understand' }).click()
  await expect(videoTitle(page)).toHaveText('First video')
  await expect(hint()).toBeVisible()
  await expect(page.getByRole('progressbar')).toHaveCount(0)

  // An open video is never replaced.
  await copy(linkOf('works_00002'))
  await comeToFront()
  await expect(videoTitle(page)).toHaveText('First video')
  await closePanel(page)
  await expect(hint()).toHaveCount(0)

  // Nor is something that is being typed.
  await linkField(page).fill('https://you')
  await comeToFront()
  await expect(linkField(page)).toHaveValue('https://you')
  await linkField(page).fill('')
  await comeToFront()
  await expect(videoTitle(page)).toHaveText('Second video')
  await closePanel(page)
  await comeToFront()
  await expect(linkField(page)).toHaveValue('')
})

test('tells about a link at once only when the user wants that', async () => {
  await page.getByRole('button', { name: 'I understand' }).click()
  await openSettings(page, 'App', 'Use copied links')
  const choice = page.getByRole('combobox', { name: 'Use copied links' })
  await choice.selectOption('Also tell me at once')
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
  await expect(videoTitle(page)).toHaveText('First video')

  await closePanel(page)
  await openSettings(page, 'App', 'Use copied links')
  await choice.selectOption('Off')
  await copy(linkOf('works_00002'))
  await page.waitForTimeout(1500)
  expect(await shown()).toHaveLength(1)
  await goHome(page)
  await comeToFront()
  await expect(linkField(page)).toHaveValue('')
})
