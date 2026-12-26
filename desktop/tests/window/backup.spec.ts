import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test, type ElectronApplication } from '@playwright/test'
import { fakeEngine } from './fake-engine'
import { launchApp, newProfile } from './launch'
import { button, download, goHome, openSettings, savedTiles, saveTo } from './screen'

/** What the user chooses in the dialogs of Windows. */
const choose = (app: ElectronApplication, file: string) =>
  app.evaluate(({ dialog }, file) => {
    dialog.showSaveDialog = () => Promise.resolve({ canceled: false, filePath: file })
    dialog.showOpenDialog = () => Promise.resolve({ canceled: false, filePaths: [file] })
  }, file)

test('moves the saved videos, settings and presets to another PC', async () => {
  const programs = fakeEngine(join(newProfile(), 'engine'), {
    works_00001: { title: 'First video' },
  })
  const copy = join(newProfile(), 'copy.json')
  const old = await launchApp(newProfile(), [], programs)
  const oldPage = await old.firstWindow()
  await saveTo(old, oldPage, newProfile())
  await download(oldPage, 'works_00001')
  await expect(await savedTiles(oldPage)).toHaveCount(1)
  await openSettings(oldPage, 'App', 'Theme')
  // It is chosen only once the setting is saved, so check() would look too early.
  await oldPage.getByRole('radio', { name: 'Dark' }).click()
  await expect(oldPage.getByRole('radio', { name: 'Dark' })).toBeChecked()
  await openSettings(oldPage, 'Lists', 'Move to another device')
  await choose(old, copy)
  await button(oldPage, 'Save a copy').click()
  await expect(oldPage.getByText('It has 1 saved video, your settings')).toBeVisible()
  await old.close()

  const fresh = await launchApp(newProfile(), [], programs)
  const page = await fresh.firstWindow()
  await saveTo(fresh, page, newProfile())
  await openSettings(page, 'Lists', 'Move to another device')
  const good = readFileSync(copy, 'utf8')
  writeFileSync(copy, good.slice(0, 100))
  await choose(fresh, copy)
  await button(page, 'Open a copy').click()
  await expect(page.getByRole('alert')).toContainText('damaged. Nothing was changed.')

  writeFileSync(copy, good)
  await button(page, 'Open a copy').click()
  const question = page.getByRole('dialog', { name: 'Add this copy?' })
  await expect(question).toContainText('This copy was made on Windows, today')
  await expect(question.getByRole('checkbox', { name: 'Add 1 saved video' })).toBeChecked()
  await button(page, 'Cancel').click()
  await openSettings(page, 'App', 'Theme')
  await expect(page.getByRole('radio', { name: 'Dark' })).not.toBeChecked()

  await openSettings(page, 'Lists', 'Move to another device')
  await button(page, 'Open a copy').click()
  await question.getByRole('button', { name: 'Add', exact: true }).click()
  await expect(
    page.getByText('1 saved video added. 1 file is not in the save folder yet.'),
  ).toBeVisible()
  await openSettings(page, 'App', 'Theme')
  await expect(page.getByRole('radio', { name: 'Dark' })).toBeChecked()
  await openSettings(page, 'Lists', 'Move to another device')
  await button(page, 'Open a copy').click()
  await expect(question).toContainText('Its saved videos are all in your list already.')
  await button(page, 'Cancel').click()
  await goHome(page)
  await expect(await savedTiles(page)).toContainText('First video')
  await fresh.close()
})
