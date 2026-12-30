import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { fakeEngine } from './fake-engine'
import { launchApp, newProfile } from './launch'

// The keys that belong to the whole window.
let profile: string
let app: ElectronApplication
let page: Page
const start = async () => {
  app = await launchApp(profile, [], fakeEngine(newProfile(), {}))
  page = await app.firstWindow()
  await expect(page.getByRole('banner')).toBeVisible()
}
test.beforeEach(async () => {
  profile = newProfile()
  await start()
})
test.afterEach(() => app.close())

const size = () =>
  app.evaluate(({ BrowserWindow }) =>
    Number(BrowserWindow.getAllWindows()[0]!.webContents.getZoomFactor().toFixed(2)),
  )
/** As a keyboard does it, also for keys that never reach the page. */
const press = (keyCode: string, ...modifiers: 'control'[]) =>
  app.evaluate(
    ({ BrowserWindow }, { keyCode, modifiers }) => {
      const { webContents } = BrowserWindow.getAllWindows()[0]!
      for (const type of ['keyDown', 'keyUp'] as const)
        webContents.sendInputEvent({ type, keyCode, modifiers })
    },
    { keyCode, modifiers },
  )

/** Presses a key until the window has this size. A made-up key press can get lost while the window draws itself. */
const pressFor = (wanted: number, key: string) =>
  expect(async () => {
    if ((await size()) !== wanted) await press(key, 'control')
    await expect.poll(size, { timeout: 2000 }).toBe(wanted)
  }).toPass()

test('makes everything larger and smaller, and keeps the size', async () => {
  // Grabmux starts twice here, and ending it can take some seconds.
  test.slow()
  await pressFor(1.1, '=')
  await pressFor(1, '-')
  await pressFor(1.1, '=')
  await pressFor(1.2, '=')
  await app.close()
  await start()
  await expect.poll(size).toBe(1.2)
  await pressFor(1, '0')
})

test('has darker grey words for who asks for more contrast', async () => {
  const grey = () =>
    page.evaluate(() => {
      const sample = document.createElement('p')
      sample.className = 'text-muted-foreground'
      document.body.append(sample)
      const { color } = getComputedStyle(sample)
      sample.remove()
      return color
    })
  for (const [colorScheme, usual, more] of [
    ['light', 'rgb(86, 94, 88)', 'rgb(63, 70, 65)'],
    ['dark', 'rgb(169, 177, 171)', 'rgb(214, 219, 215)'],
  ] as const) {
    await page.emulateMedia({ colorScheme, contrast: 'no-preference' })
    expect(await grey()).toBe(usual)
    await page.emulateMedia({ colorScheme, contrast: 'more' })
    expect(await grey()).toBe(more)
  }
})
