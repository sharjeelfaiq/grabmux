import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { linkOf } from './fake-details'
import { fakeEngine } from './fake-engine'
import { launchApp, newProfile } from './launch'
import { pasteLink } from './paste'
import {
  button,
  download,
  openPart,
  openSettings,
  option,
  panel,
  savedTiles,
  saveTo,
  useMenu,
  videoTitle,
} from './screen'

// The two ways back that every Windows program has. Escape and the buttons have tests of their own.
let app: ElectronApplication
let page: Page
test.beforeEach(async () => {
  const videos = { works_00001: { title: 'Kites' }, works_00002: { title: 'Boats' } }
  app = await launchApp(newProfile(), [], fakeEngine(newProfile(), videos))
  page = await app.firstWindow()
  await saveTo(app, page, newProfile())
  await download(page, 'works_00001')
  await expect(await savedTiles(page)).toHaveCount(1)
})
test.afterEach(() => app.close())

const byKeys = () => page.keyboard.press('Alt+ArrowLeft')
/** What the fourth button of a mouse does. */
const byMouse = () =>
  app.evaluate(({ BrowserWindow }) => {
    const { webContents } = BrowserWindow.getAllWindows()[0]!
    const at = { x: 300, y: 300, clickCount: 1 }
    void webContents.debugger.attach()
    return ['mousePressed', 'mouseReleased']
      .reduce(
        (last, type) =>
          last.then(
            () =>
              webContents.debugger.sendCommand('Input.dispatchMouseEvent', {
                ...{ type, button: 'back', buttons: type === 'mousePressed' ? 8 : 0 },
                ...at,
              }) as Promise<void>,
          ),
        Promise.resolve(),
      )
      .finally(() => webContents.debugger.detach())
  })

for (const [name, back] of [
  ['the back button of a mouse', byMouse],
  ['Alt and the left arrow', byKeys],
] as const) {
  test(`goes one step back with ${name}`, async () => {
    // On the first page there is nothing to go back to.
    await back()
    await expect(await savedTiles(page)).toHaveCount(1)

    await openSettings(page, 'Help')
    await button(page, 'About and licences').click()
    await expect(page.getByRole('heading', { name: /^About/ })).toBeVisible()
    await back()
    await expect(page.getByRole('navigation', { name: 'Settings' })).toBeVisible()
    await back()
    await expect(button(page, 'Watch: Kites')).toBeVisible()

    await button(page, 'Watch: Kites').click()
    const watch = page.getByRole('main', { name: 'Watch' })
    await button(page, 'Options').click()
    const options = page.getByRole('group', { name: 'Options' })
    await expect(options).toBeVisible()
    await back()
    await expect(options).toBeHidden()
    await expect(watch).toBeVisible()
    await back()
    await expect(watch).toHaveCount(0)

    await pasteLink(page, linkOf('works_00002'))
    await (await option(page, 'File type')).click()
    await back()
    await expect(page.getByRole('dialog', { name: 'Options' })).toBeVisible()
    await back()
    await expect(videoTitle(page)).toHaveText('Boats')
    await back()
    await expect(panel(page)).toHaveCount(0)
    await expect(button(page, 'Watch: Kites')).toBeVisible()
  })
}

test('comes back to the part where the user was, and closes a question as its No', async () => {
  await openPart(page, 'Downloading')
  await openSettings(page, 'Help')
  await byKeys()
  await expect(page.getByRole('region', { name: 'Last download' })).toBeVisible()
  await openPart(page, 'Saved')
  await useMenu(page, 'Kites', 'Delete file')
  await expect(panel(page)).toBeVisible()
  await byKeys()
  await expect(panel(page)).toHaveCount(0)
  await expect(button(page, 'Watch: Kites')).toBeVisible()
})

test('never loses what was typed', async () => {
  await useMenu(page, 'Kites', 'Change name')
  const name = panel(page).getByRole('textbox', { name: 'Name' })
  await name.fill('Kites in the wind')
  await button(page, 'Cancel').focus()
  await byKeys()
  await expect(name).toHaveValue('Kites in the wind')
  await expect(name).toBeFocused()
  await name.press('Enter')
  await expect(panel(page)).toHaveCount(0)
  await expect(button(page, 'Watch: Kites in the wind')).toBeVisible()

  // Without a change there is nothing to lose.
  await useMenu(page, 'Kites in the wind', 'Change name')
  await byKeys()
  await expect(panel(page)).toHaveCount(0)
})
