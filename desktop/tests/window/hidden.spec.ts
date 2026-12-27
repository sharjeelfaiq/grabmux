import { execFile } from 'node:child_process'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import electronPath from 'electron'
import { fakeEngine } from './fake-engine'
import { launchApp, newProfile, projectRoot } from './launch'
import { addToQueue, button, openPart, openSettings, queueRows, savedTiles, saveTo } from './screen'

// The real window and the real icon beside the clock. Only its menu is read instead of shown.

let app: ElectronApplication
let page: Page
let profile: string

interface Seen {
  icon?: Electron.Tray
  text: string
  menu?: Electron.Menu
  shownNotifications: Electron.Notification[]
  questions: string[]
}

test.beforeEach(async () => {
  profile = newProfile()
  const videos = { works_00001: { title: 'First video' }, works_00002: { title: 'Second video' } }
  app = await launchApp(profile, [], fakeEngine(join(profile, 'fake'), videos))
  page = await app.firstWindow()
  await app.evaluate(({ Tray }) => {
    const seen = globalThis as unknown as Seen
    const { setToolTip } = Tray.prototype
    Tray.prototype.setToolTip = function (this: Electron.Tray, text: string) {
      seen.icon = this
      seen.text = text
      setToolTip.call(this, text)
    }
    Tray.prototype.popUpContextMenu = (menu) => void (seen.menu = menu)
  })
  await saveTo(app, page, newProfile())
  await addToQueue(page, 'works_00001', 'works_00002')
})
test.afterEach(() => app.close())

const state = () =>
  app.evaluate(({ BrowserWindow }) => {
    const window = BrowserWindow.getAllWindows()[0]!
    return {
      isVisible: window.isVisible(),
      isMinimized: window.isMinimized(),
      isMaximized: window.isMaximized(),
      bounds: window.getNormalBounds(),
    }
  })
const minimise = async () => {
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.minimize())
  await expect.poll(async () => (await state()).isVisible).toBe(false)
}
const text = () => app.evaluate(() => (globalThis as unknown as Seen).text)
const press = (kind: 'click' | 'right-click') =>
  app.evaluate((_, kind) => void (globalThis as unknown as Seen).icon!.emit(kind), kind)
const menu = async () => {
  await press('right-click')
  return app.evaluate(() =>
    (globalThis as unknown as Seen).menu!.items.map(({ label }) => label).filter(Boolean),
  )
}
const choose = (label: string) =>
  app.evaluate((_, label) => {
    const { items } = (globalThis as unknown as Seen).menu!
    items.find((item) => item.label === label)!.click()
  }, label)
const isBack = async () => {
  const { isVisible, isMinimized } = await state()
  return isVisible && !isMinimized
}

const reopen = async () => {
  app = await launchApp(profile, [], fakeEngine(join(profile, 'again'), {}))
  page = await app.firstWindow()
}

test('a minimised window waits beside the clock, and a click brings it back as it was', async () => {
  const before = await state()
  await minimise()
  const told = () =>
    app.evaluate(() => (globalThis as unknown as Seen).shownNotifications.map(({ title }) => title))
  expect(await told()).toEqual(['Grabmux is still open'])
  await press('click')
  await expect.poll(isBack).toBe(true)
  expect(await state()).toEqual(before)

  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.maximize())
  await expect.poll(async () => (await state()).isMaximized).toBe(true)
  await minimise()
  // It is said only once.
  expect(await told()).toHaveLength(1)
  await press('click')
  await expect.poll(isBack).toBe(true)
  expect((await state()).isMaximized).toBe(true)
})

test('starting Grabmux again brings the hidden window back', async () => {
  await minimise()
  const args = [projectRoot, `--user-data-dir=${profile}`]
  await promisify(execFile)(electronPath as unknown as string, args, { timeout: 15_000 })
  await expect.poll(isBack).toBe(true)
})

test('the icon says what waits, starts it, and downloads go on while the window is hidden', async () => {
  await minimise()
  await expect.poll(text).toBe('Grabmux\nWaiting: 2 videos')
  expect(await menu()).toEqual(['Open Grabmux', 'Start waiting downloads', 'Exit Grabmux'])
  await choose('Start waiting downloads')
  await expect.poll(text, { timeout: 20_000 }).toBe('Grabmux')
  expect((await state()).isVisible).toBe(false)
  expect(await menu()).toEqual(['Open Grabmux', 'Exit Grabmux'])
  await choose('Open Grabmux')
  await expect.poll(isBack).toBe(true)
  await expect(await savedTiles(page)).toHaveCount(2)
})

test('Exit in its menu ends Grabmux, and what waits is still there next time', async () => {
  await minimise()
  await menu()
  const closed = app.waitForEvent('close')
  await choose('Exit Grabmux')
  await closed
  await reopen()
  await openPart(page, 'Downloading')
  await expect(queueRows(page)).toHaveCount(2)
  await expect(button(page, 'Start all')).toBeVisible()
})

/** Answers the question of the close button, and notes what it said. */
const answer = (response: number, checkboxChecked = false) =>
  app.evaluate(
    ({ dialog }, reply) => {
      const seen = globalThis as unknown as Seen
      seen.questions = []
      dialog.showMessageBox = (...args: unknown[]) => {
        seen.questions.push((args.at(-1) as Electron.MessageBoxOptions).message)
        return Promise.resolve(reply)
      }
    },
    { response, checkboxChecked },
  )
const questions = () => app.evaluate(() => (globalThis as unknown as Seen).questions)
const close = () => app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.close())
const [KEEP, EXIT, CANCEL] = [0, 1, 2]

test('the close button asks, and Keep running hides the window', async () => {
  await answer(CANCEL)
  await close()
  await expect.poll(questions).toEqual(['Keep Grabmux running?'])
  expect((await state()).isVisible).toBe(true)
  await answer(KEEP)
  await close()
  await expect.poll(async () => (await state()).isVisible).toBe(false)
  await press('click')
  await expect.poll(isBack).toBe(true)
  await answer(EXIT)
  const closed = app.waitForEvent('close')
  await close()
  await closed
  await reopen()
})

test('the answer can be remembered, and Settings change it', async () => {
  await answer(KEEP, true)
  await close()
  await expect.poll(async () => (await state()).isVisible).toBe(false)
  await press('click')
  await expect.poll(isBack).toBe(true)
  await close()
  await expect.poll(async () => (await state()).isVisible).toBe(false)
  expect(await questions()).toHaveLength(1)
  await press('click')

  // Playwright says that its page is always visible and in front, so it hears nothing of this.
  await page.evaluate(() => window.dispatchEvent(new Event('focus')))
  await openSettings(page, 'App', 'Close button')
  const choice = (name: string) => page.getByRole('radio', { name, exact: true })
  await expect(choice('Keep running')).toBeChecked()
  // It is chosen as soon as it is stored, and a busy PC needs a moment for that.
  await choice('Exit').click({ force: true })
  await expect(choice('Exit')).toBeChecked()
  const closed = app.waitForEvent('close')
  await close()
  await closed
  await reopen()
})

test('a chosen start time counts while the window is hidden, and keeps the PC awake meanwhile', async () => {
  const awake = () =>
    app.evaluate(() => (globalThis as unknown as { awake: string[] }).awake.join(' '))
  await app.evaluate(({ powerSaveBlocker }) => {
    const seen: string[] = []
    Object.assign(globalThis, { awake: seen })
    powerSaveBlocker.start = (kind) => seen.push(kind)
    powerSaveBlocker.stop = () => Boolean(seen.push('may sleep'))
  })
  await minimise()
  await page.evaluate(() =>
    grabmux.scheduleQueue({ startAt: Date.now() + 1500, pauseAt: null, staysAwake: false }),
  )
  expect(await awake()).toBe('')
  const notices = () =>
    app.evaluate(() => (globalThis as unknown as Seen).shownNotifications.map(({ body }) => body))
  await expect.poll(notices, { timeout: 25_000 }).toContain('2 videos saved')
  expect((await state()).isVisible).toBe(false)
  await expect.poll(awake).toMatch(/^prevent-app-suspension.* may sleep$/)
  // A click on what Windows shows opens the page with the news.
  await app.evaluate(
    () => void (globalThis as unknown as Seen).shownNotifications.at(-1)!.emit('click'),
  )
  await expect.poll(isBack).toBe(true)
  await expect(await savedTiles(page)).toHaveCount(2)
})
