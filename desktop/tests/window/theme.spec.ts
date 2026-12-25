import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { launchApp, newProfile } from './launch'

const LIGHT = 'rgb(255, 255, 255)'
const DARK = 'rgb(24, 28, 26)'

async function open(profile: string) {
  const app = await launchApp(profile)
  const page = await app.firstWindow()
  // Playwright pretends that Windows is light. Here the app decides.
  await page.emulateMedia({ colorScheme: null })
  return { app, page }
}
const background = (page: Page) => expect(page.locator('body'))
const source = (app: ElectronApplication) =>
  app.evaluate(({ nativeTheme }) => nativeTheme.themeSource)
const windowColour = (app: ElectronApplication) =>
  app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.getBackgroundColor())
const theme = (page: Page, name: string) =>
  page.getByRole('radiogroup', { name: 'Theme' }).getByRole('radio', { name })
const openSettings = (page: Page) =>
  page.getByRole('navigation').getByRole('button', { name: 'Settings' }).click()

test('follows Windows until the user chooses a theme, and keeps the choice', async () => {
  const profile = newProfile()
  let { app, page } = await open(profile)
  try {
    expect(await source(app)).toBe('system')
    const isDark = await app.evaluate(({ nativeTheme }) => nativeTheme.shouldUseDarkColors)
    await background(page).toHaveCSS('background-color', isDark ? DARK : LIGHT)

    await openSettings(page)
    await expect(theme(page, 'Same as Windows')).toBeChecked()
    await theme(page, 'Light').click()
    await background(page).toHaveCSS('background-color', LIGHT)
    await expect.poll(() => windowColour(app)).toBe('#FFFFFF')
    await theme(page, 'Dark').click()
    await background(page).toHaveCSS('background-color', DARK)
    await expect.poll(() => windowColour(app)).toBe('#181C1A')
  } finally {
    await app.close()
  }

  ;({ app, page } = await open(profile))
  try {
    await background(page).toHaveCSS('background-color', DARK)
    expect(await windowColour(app)).toBe('#181C1A')
    await openSettings(page)
    await expect(theme(page, 'Dark')).toBeChecked()
    await theme(page, 'Same as Windows').click()
    await expect.poll(() => source(app)).toBe('system')
  } finally {
    await app.close()
  }
})
