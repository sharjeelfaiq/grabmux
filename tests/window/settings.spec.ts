import { mkdirSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { fakeDetails, linkOf, sampleVideo } from './fake-details'
import { launchApp, newProfile } from './launch'
import { pasteLink } from './paste'

/** Answers the Windows folder picker. Null means that the user closed it. */
const answerPicker = (app: ElectronApplication, folder: string | null) =>
  app.evaluate(({ dialog }, folder) => {
    dialog.showOpenDialog = () =>
      Promise.resolve({ canceled: !folder, filePaths: folder ? [folder] : [] })
  }, folder)

const openPage = (page: Page, name: string) =>
  page.getByRole('navigation').getByRole('button', { name }).click()

test('changes the folder and the default quality, and keeps both after a restart', async () => {
  const profile = newProfile()
  const folder = join(profile, 'My videos')
  mkdirSync(folder)

  let app = await launchApp(profile)
  try {
    const page = await app.firstWindow()
    const footer = page.getByRole('contentinfo')
    await answerPicker(app, folder)
    await footer.getByRole('button', { name: 'Change folder' }).click()
    await expect(footer).toContainText(folder)
    await answerPicker(app, null)
    await footer.getByRole('button', { name: 'Change folder' }).click()
    await expect(footer).toContainText(folder)

    await openPage(page, 'Settings')
    await expect(page.getByRole('main')).toContainText(folder)
    await page.getByLabel('Default quality').selectOption('Plays anywhere (MP4)')
  } finally {
    await app.close()
  }

  app = await launchApp(profile)
  try {
    const page = await app.firstWindow()
    await expect(page.getByRole('contentinfo')).toContainText(folder)
    await fakeDetails(app, { sample_0001: { reply: { status: 'ok', video: sampleVideo } } })
    await pasteLink(page, linkOf('sample_0001'))
    await expect(page.getByRole('radio', { name: /Plays anywhere/ })).toBeChecked()
    await openPage(page, 'Settings')
    await expect(page.getByLabel('Default quality')).toHaveValue('compatible')
  } finally {
    await app.close()
  }
})

test('reports a folder that is gone until another one is chosen', async () => {
  const profile = newProfile()
  const folder = join(profile, 'gone')
  const other = join(profile, 'other')
  mkdirSync(folder)
  mkdirSync(other)
  const app = await launchApp(profile)
  try {
    const page = await app.firstWindow()
    await answerPicker(app, folder)
    await page.getByRole('button', { name: 'Change folder' }).click()
    await expect(page.getByRole('contentinfo')).toContainText(folder)
    rmSync(folder, { recursive: true })
    await page.evaluate(() => window.dispatchEvent(new Event('focus')))
    const warning = page.getByText('This folder was not found. Choose another one.')
    await expect(warning).toBeVisible()
    await openPage(page, 'Settings')
    await expect(warning).toBeVisible()

    await answerPicker(app, other)
    await page.getByRole('button', { name: 'Change folder' }).click()
    await expect(page.getByRole('main')).toContainText(other)
    await expect(warning).toHaveCount(0)
  } finally {
    await app.close()
  }
})
