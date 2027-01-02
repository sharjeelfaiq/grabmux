import { existsSync, mkdirSync, readdirSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { fakeEngine } from './fake-engine'
import { launchApp, newProfile } from './launch'
import { answerPicker, button, download, goHome, openSettings, savedTiles, saveTo } from './screen'

// Each file gets its name only after this time, because the small ones of a test are copied at once.
const slowDown = (app: ElectronApplication, ms: number) =>
  app.evaluate((_, ms) => {
    const slow = globalThis as { linkDelay?: number }
    const isFirst = slow.linkDelay === undefined
    slow.linkDelay = ms
    if (!isFirst) return
    const fs = process.getBuiltinModule('node:fs/promises')
    const { link } = fs
    fs.link = async (...names) => {
      await new Promise((done) => setTimeout(done, slow.linkDelay))
      return link(...names)
    }
    process.getBuiltinModule('node:module').syncBuiltinESMExports()
  }, ms)
const line = (page: Page) => page.getByRole('region', { name: 'Back up and restore', exact: true })
const openLine = (page: Page) => openSettings(page, 'Lists', 'Back up and restore')
const videosIn = (folder: string) =>
  readdirSync(folder).filter((name) => /^[^.].*\.mp4$/.test(name))

test('copies the videos into a folder, goes on after a stop, and brings them back', async () => {
  const ids = ['works_00001', 'works_00002', 'works_00003']
  const programs = fakeEngine(
    join(newProfile(), 'engine'),
    Object.fromEntries(ids.map((id, index) => [id, { title: `Video ${index + 1}` }])),
  )
  const old = await launchApp(newProfile(), [], programs)
  const page = await old.firstWindow()
  const saveFolder = newProfile()
  await saveTo(old, page, saveFolder)
  for (const id of ids) await download(page, id)
  await expect(await savedTiles(page)).toHaveCount(3)

  await openLine(page)
  await expect(line(page)).toContainText('Whoever can open the folder can see all of it.')
  await expect(button(page, 'Back up now')).toHaveCount(0)
  const drive = newProfile()
  await answerPicker(old, drive)
  await button(page, 'Choose a folder').click()
  const folder = join(drive, 'Grabmux backup')
  await expect(line(page)).toContainText(folder)

  await slowDown(old, 1500)
  await button(page, 'Back up now').click()
  await expect(line(page).getByRole('status')).toContainText(/Copying 2 of 3: Video \d/)
  // Nobody loses it by closing the window.
  const question = await old.evaluate(({ BrowserWindow, dialog }) => {
    return new Promise<string>((asked) => {
      dialog.showMessageBox = (...args: unknown[]) => {
        asked((args.at(-1) as Electron.MessageBoxOptions).message)
        return Promise.resolve({ response: 2, checkboxChecked: false })
      }
      BrowserWindow.getAllWindows()[0]!.close()
    })
  })
  expect(question).toBe('Your videos are still being copied.')
  // It goes on while the user is elsewhere.
  await goHome(page)
  await openLine(page)
  await button(page, 'Stop').focus()
  await page.keyboard.press('Enter')
  await expect(line(page).getByRole('status')).toContainText(
    /Stopped\. [12] of 3 files are copied\. Press Back up now to go on\./,
  )
  await expect(button(page, 'Back up now')).toBeFocused()
  expect(existsSync(join(folder, 'Grabmux backup.json'))).toBe(true)
  expect(readdirSync(folder).filter((name) => name.endsWith('.part'))).toEqual([])
  await slowDown(old, 0)
  await button(page, 'Back up now').click()
  await expect(line(page).getByRole('status')).toContainText(/[12] files? copied\. [12] w/)
  await expect(line(page)).toContainText('Last backup today')
  expect(videosIn(folder)).toEqual(videosIn(saveFolder))
  await button(page, 'Back up now').click()
  await expect(line(page)).toContainText(
    'Nothing new. All 3 files are in the backup folder already.',
  )
  await old.close()

  rmSync(join(folder, videosIn(folder)[0]!))
  const fresh = await launchApp(newProfile(), [], programs)
  const newPage = await fresh.firstWindow()
  const newVideos = newProfile()
  await saveTo(fresh, newPage, newVideos)
  await openLine(newPage)
  await answerPicker(fresh, newProfile())
  await button(newPage, 'Restore from a backup').click()
  await expect(line(newPage).getByRole('alert')).toContainText('There is no list from Grabmux')
  await answerPicker(fresh, drive)
  await button(newPage, 'Restore from a backup').click()
  const dialog = newPage.getByRole('dialog', { name: 'Restore this backup?' })
  await expect(dialog).toContainText('This backup was made on Windows, today')
  await expect(dialog).toContainText('3 saved videos are in it.')
  await expect(dialog).toContainText('2 will be copied to this PC')
  await expect(dialog).toContainText('1 has no file here.')
  await dialog.getByRole('button', { name: 'Cancel' }).click()
  expect(videosIn(newVideos)).toEqual([])

  await button(newPage, 'Restore from a backup').click()
  await dialog.getByRole('button', { name: 'Restore', exact: true }).click()
  await expect(line(newPage).getByRole('status')).toContainText(
    '2 videos were restored. 1 has no file here.',
  )
  expect(videosIn(newVideos)).toEqual(videosIn(folder))
  await goHome(newPage)
  await expect(await savedTiles(newPage)).toHaveCount(3)
  await fresh.close()
})

test('offers Google Drive only where it is, and saves and backs up there', async () => {
  const programs = fakeEngine(join(newProfile(), 'engine'), { works_00001: { title: 'Kites' } })
  const plain = await launchApp(newProfile(), [], programs)
  const none = await plain.firstWindow()
  await openSettings(none, 'Saving', 'Save to')
  await expect(button(none, 'Change folder')).toBeVisible()
  await openLine(none)
  await expect(button(none, 'Choose a folder')).toBeVisible()
  await expect(button(none, 'Use Google Drive')).toHaveCount(0)
  await plain.close()

  // It stands in for the letter of Drive, which takes only complete files.
  const virtual = newProfile()
  const mine = join(virtual, 'My Drive')
  for (const name of [mine, join(virtual, '.shortcut-targets-by-id')]) mkdirSync(name)
  process.env['GRABMUX_TEST_DRIVE'] = JSON.stringify({ virtual })
  const app = await launchApp(newProfile(), [], programs).finally(
    () => delete process.env['GRABMUX_TEST_DRIVE'],
  )
  const page = await app.firstWindow()
  await saveTo(app, page, newProfile())
  await openSettings(page, 'Saving', 'Save to')
  const folder = page.getByRole('region', { name: 'Save to', exact: true })
  await expect(folder).toContainText(`Found on this PC: ${mine}`)
  await button(page, 'Use Google Drive').click()
  await expect(folder).toContainText(join(mine, 'Grabmux'))
  await expect(folder).toContainText(
    'This folder is in Google Drive. Grabmux works on this PC first, so Drive gets only finished files. Grabmux cannot see when Drive has copied them to your account. This drive takes no file over 4 GB.',
  )
  await expect(button(page, 'Use Google Drive')).toHaveCount(0)
  await goHome(page)
  await download(page, 'works_00001')
  await expect(await savedTiles(page)).toHaveCount(1)
  expect(videosIn(join(mine, 'Grabmux'))).toHaveLength(1)
  expect(readdirSync(join(mine, 'Grabmux'))).toHaveLength(1)

  await openLine(page)
  await button(page, 'Use Google Drive').click()
  await expect(line(page)).toContainText(join(mine, 'Grabmux backup'))
  await expect(line(page)).toContainText(
    'Google Drive copies this folder to your account by itself.',
  )
  await expect(line(page)).toContainText('so a backup there keeps every file twice.')
  await button(page, 'Back up now').click()
  await expect(line(page).getByRole('status')).toContainText('1 file copied.')
  expect(videosIn(join(mine, 'Grabmux backup'))).toEqual(videosIn(join(mine, 'Grabmux')))
  await app.close()
})
