import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { launchApp } from './launch'
import { button, openSettings } from './screen'

const ADDRESS = 'https://grabmux.app/download'
let app: ElectronApplication
let page: Page

test.beforeEach(async () => {
  app = await launchApp()
  page = await app.firstWindow()
  await page.emulateMedia({ reducedMotion: 'reduce' })
  // Never touches the clipboard or the browser of the person who runs the tests.
  await app.evaluate(({ clipboard, shell }) => {
    const record = { copied: [] as string[], opened: [] as string[] }
    Object.assign(globalThis, { record })
    clipboard.writeText = (text) => {
      record.copied.push(text)
      return Promise.resolve()
    }
    shell.openExternal = (address) => {
      record.opened.push(address)
      return Promise.resolve()
    }
  })
})
test.afterEach(() => app.close())

const main = () => page.getByRole('main')
const part = (name: string) => main().getByRole('region', { name, exact: true })
const record = () =>
  app.evaluate(
    () => (globalThis as unknown as { record: { copied: string[]; opened: string[] } }).record,
  )
async function openApps() {
  await openSettings(page, 'App')
  await button(page, 'Apps').click()
  await expect(page.getByRole('heading', { level: 1, name: 'Apps' })).toBeVisible()
}

for (const theme of ['light', 'dark'] as const) {
  test(`shows both apps and the code for a phone, ${theme}`, async () => {
    await page.emulateMedia({ colorScheme: theme })
    await openApps()
    const phone = part('Grabmux for Android')
    const windows = part('Grabmux for Windows')
    await expect(phone).toContainText('Needs Android 10 or newer.')
    await expect(phone).not.toContainText('You are using this one')
    const version = await app.evaluate(({ app }) => app.getVersion())
    await expect(windows).toContainText(`You are using this one, version ${version}`)

    const code = phone.getByRole('img', { name: 'Code for the camera of your phone' })
    await expect(code).toHaveAttribute('data-code', ADDRESS)
    // Many cameras read nothing but black on white, also when all around it is dark.
    await expect(code.locator('rect')).toHaveCSS('fill', 'rgb(255, 255, 255)')
    await expect(code.locator('path')).toHaveCSS('fill', 'rgb(0, 0, 0)')
    expect((await code.boundingBox())!.width).toBeGreaterThan(140)

    await expect(phone).toContainText(ADDRESS)
    await phone.getByRole('button', { name: 'Copy the address' }).click()
    await expect(phone.getByRole('status')).toHaveText('Copied')
    expect(await record()).toEqual({ copied: [ADDRESS], opened: [] })
  })
}

for (const name of ['Terminal', 'AI apps']) {
  test(`leads from ${name} to its line in Settings, with the keyboard`, async () => {
    await openApps()
    await part('Grabmux for Windows').getByRole('button', { name }).focus()
    await page.keyboard.press('Enter')
    await expect(page.getByRole('heading', { level: 1, name: 'Settings' })).toBeVisible()
    await expect(part(name).locator('[aria-expanded]').first()).toHaveAttribute(
      'aria-expanded',
      'true',
    )
  })
}

test('is found in the list of functions, and goes back to Settings', async () => {
  await openSettings(page, 'Help')
  await button(page, 'What Grabmux can do').click()
  await main().getByRole('searchbox').fill('install')
  await main()
    .getByRole('button', { name: /^Apps / })
    .click()
  await button(page, 'Open Apps').click()
  await expect(page.getByRole('heading', { level: 1, name: 'Apps' })).toBeVisible()
  await button(page, 'Back to Settings').click()
  await expect(page.getByRole('heading', { level: 1, name: 'Settings' })).toBeVisible()
})
