import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { fakeEngine } from './fake-engine'
import { launchApp, newProfile } from './launch'
import { button, download, now, openSettings, saveTo } from './screen'

// The errors are made here, in the real window and in the real code behind it.
let app: ElectronApplication
let page: Page
test.beforeEach(async () => {
  const videos = { works_00001: { title: 'Kites', download: 'hang' as const } }
  app = await launchApp(newProfile(), [], fakeEngine(join(newProfile(), 'engine'), videos))
  page = await app.firstWindow()
  await saveTo(app, page, newProfile())
})
test.afterEach(() => app.close())

const copied = () => app.evaluate(({ clipboard }) => clipboard.readText())
/** Answers the question of Windows with these buttons, one after the other, and counts the questions. */
const answer = (...buttons: string[]) =>
  app.evaluate(({ dialog, app, clipboard }, buttons) => {
    const seen = Object.assign(globalThis, { asked: 0, ended: [] as string[] })
    clipboard.writeText('')
    dialog.showMessageBox = ((...args: Electron.MessageBoxOptions[]) => {
      seen.asked++
      const next = buttons.shift() ?? 'Not now'
      const place = args.at(-1)!.buttons!.indexOf(next)
      // The question about the running download at the end of a test. The second button stops it.
      return Promise.resolve({ response: place < 0 ? 1 : place })
    }) as typeof dialog.showMessageBox
    app.relaunch = () => void seen.ended.push('relaunch')
    app.exit = () => void seen.ended.push('exit')
  }, buttons)
const seen = () =>
  app.evaluate(() => {
    const { asked, ended } = globalThis as unknown as { asked: number; ended: string[] }
    return { asked, ended }
  })

test('shows a calm page in place of one with an error, and downloads go on', async () => {
  await download(page, 'works_00001')
  await expect(now(page)).toBeVisible()
  await app.evaluate(({ BrowserWindow }) =>
    BrowserWindow.getAllWindows()[0]!.webContents.send('queue:event', {
      ...{ items: [{ id: 1, state: 'waiting', title: { 'My holiday': 1 } }], groups: [] },
      ...{ stop: null, hold: null, blocked: [], planned: [], reminders: [], isRunning: false },
    }),
  )
  await expect(page.getByRole('heading', { name: 'Something went wrong' })).toBeVisible()
  await answer()
  await button(page, 'Copy report').click()
  await expect(page.getByRole('status')).toContainText('nothing was sent')
  const report = await copied()
  expect(report).toMatch(/errors on this device: 1\n[^]*, page\nTypeError: .*\n {2}\S+/)
  expect(report).not.toMatch(/holiday|Kites|Users|:\/\//)
  await button(page, 'Open again').click()
  await expect(now(page)).toContainText('Kites')
  await openSettings(page, 'Help', 'Downloads and errors')
  await button(page, 'Copy report').click()
  expect(await copied()).toBe(report)
})

test('asks once after an error behind the window, and offers the report', async () => {
  await answer('Copy report', 'Open again')
  const fail = () =>
    app.evaluate(() => void setTimeout(() => (null as unknown as { title: string }).title))
  await fail()
  await expect.poll(seen).toEqual({ asked: 2, ended: ['relaunch', 'exit'] })
  expect(await copied()).toMatch(/, backend\nTypeError: Cannot read properties of null/)
  await fail()
  // Something that nobody waited for is only noted.
  await app.evaluate(() => void Promise.reject(new Error('Forgotten')))
  await expect.poll(() => page.evaluate(async () => (await grabmux.getHealth()).crashes)).toBe(3)
  expect((await seen()).asked).toBe(2)
})

test('brings a crashed window back while a download goes on', async () => {
  await download(page, 'works_00001')
  await expect(now(page)).toBeVisible()
  await answer('Not now')
  const crash = () =>
    app.evaluate(({ BrowserWindow }) =>
      BrowserWindow.getAllWindows()[0]!.webContents.forcefullyCrashRenderer(),
    )
  const inPage = (code: string) =>
    app.evaluate(
      ({ BrowserWindow }, code) =>
        BrowserWindow.getAllWindows()[0]!.webContents.executeJavaScript(code) as Promise<unknown>,
      code,
    )
  for (let count = 1; count <= 3; count++) {
    await crash()
    // A question asked while the window is changing can stay without an answer, so it is asked again.
    const text = () =>
      Promise.race([
        inPage('document.body.innerText').catch(() => ''),
        new Promise((done) => setTimeout(done, 1000, '')),
      ])
    await expect.poll(text, { timeout: 15_000 }).toMatch(/Downloading/)
    const title = 'grabmux.getQueue().then(({ recording }) => recording?.video.title)'
    expect(await inPage(title)).toBe('Kites')
    expect(await inPage('grabmux.getHealth().then(({ crashes }) => crashes)')).toBe(count)
  }
  expect((await seen()).asked).toBe(0)
  // Now it does not help any more.
  await crash()
  await expect.poll(async () => (await seen()).asked).toBe(1)
})
