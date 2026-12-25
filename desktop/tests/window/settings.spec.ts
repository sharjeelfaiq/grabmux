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
    const place = page.getByRole('group', { name: 'Save folder' })
    await answerPicker(app, folder)
    await place.getByRole('button', { name: 'Change folder' }).click()
    await expect(place).toContainText(folder)
    await answerPicker(app, null)
    await place.getByRole('button', { name: 'Change folder' }).click()
    await expect(place).toContainText(folder)

    await openPage(page, 'Settings')
    await expect(page.getByRole('main')).toContainText(folder)
    await page.getByLabel('Default quality').selectOption('Plays anywhere')
  } finally {
    await app.close()
  }

  app = await launchApp(profile)
  try {
    const page = await app.firstWindow()
    await expect(page.getByRole('group', { name: 'Save folder' })).toContainText(folder)
    await fakeDetails(app, { sample_0001: { reply: { status: 'ok', video: sampleVideo } } })
    await pasteLink(page, linkOf('sample_0001'))
    await expect(page.getByRole('radio', { name: /Plays anywhere/ })).toBeChecked()
    await openPage(page, 'Settings')
    await expect(page.getByLabel('Default quality')).toHaveValue('compatible')
  } finally {
    await app.close()
  }
})

test('writes details, chapters and covers into the files as the user wants', async () => {
  const app = await launchApp()
  try {
    const page = await app.firstWindow()
    await openPage(page, 'Settings')
    const details = page.getByRole('radiogroup', { name: 'Details in the file' })
    await expect(details.getByRole('radio', { name: 'On' })).toBeChecked()
    await details.getByRole('radio', { name: 'Off' }).check()
    const chapters = page.getByRole('radiogroup', { name: 'Chapters in the file' })
    await expect(chapters.getByRole('radio', { name: 'On' })).toBeChecked()
    await chapters.getByRole('radio', { name: 'Off' }).check()
    const cover = page.getByRole('radiogroup', { name: 'Cover of sound files' })
    await expect(cover.getByRole('radio', { name: 'Whole picture' })).toBeChecked()
    await cover.getByRole('radio', { name: 'Cut to a square' }).check()
    const videos = page.getByRole('radiogroup', { name: 'Cover of videos' })
    await expect(videos.getByRole('radio', { name: 'Off' })).toBeChecked()
    await videos.getByRole('radio', { name: 'On' }).check()
    await page.reload()
    await openPage(page, 'Settings')
    await expect(details.getByRole('radio', { name: 'Off' })).toBeChecked()
    await expect(chapters.getByRole('radio', { name: 'Off' })).toBeChecked()
    await expect(cover.getByRole('radio', { name: 'Cut to a square' })).toBeChecked()
    await expect(videos.getByRole('radio', { name: 'On' })).toBeChecked()
  } finally {
    await app.close()
  }
})

test('starts with MP4 and keeps another default format after a restart', async () => {
  const profile = newProfile()
  const format = (page: Page, name: string) =>
    page.getByRole('radiogroup', { name: 'Default format' }).getByRole('radio', { name })
  let app = await launchApp(profile)
  try {
    const page = await app.firstWindow()
    await openPage(page, 'Settings')
    await expect(format(page, 'MP4')).toBeChecked()
    await format(page, 'MKV').click()
    await expect(format(page, 'MKV')).toBeChecked()
  } finally {
    await app.close()
  }

  app = await launchApp(profile)
  try {
    const page = await app.firstWindow()
    await fakeDetails(app, { sample_0001: { reply: { status: 'ok', video: sampleVideo } } })
    await pasteLink(page, linkOf('sample_0001'))
    await expect(page.getByRole('radio', { name: 'MKV' })).toBeChecked()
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
    await expect(page.getByRole('group', { name: 'Save folder' })).toContainText(folder)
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

test('shows the engine versions and checks for updates on request', async () => {
  const app = await launchApp()
  try {
    const page = await app.firstWindow()
    await app.evaluate(({ ipcMain }) => {
      let channelInstalled = false
      const engine = (name: string, installed: string, update: string | null) => ({
        name,
        installed,
        update,
        previous: channelInstalled ? '2.9.8' : null,
      })
      const answer = (channel: string, update: string | null, checkedAt: number | null) => {
        ipcMain.removeHandler(channel)
        ipcMain.handle(channel, () => {
          channelInstalled = channel === 'engines:install'
          return {
            engines: [engine('yt-dlp', '2026.12.12', null), engine('deno', '2.9.9', update)],
            channel: 'stable',
            checkedAt,
            problem: null,
          }
        })
      }
      answer('engines:get', null, null)
      answer('engines:check', '2.9.10', 1_798_000_000_000)
      answer('engines:install', null, 1_798_000_000_000)
      answer('engines:use-previous', '2.9.10', 1_798_000_000_000)
    })
    await openPage(page, 'Settings')
    await expect(page.getByRole('row', { name: 'yt-dlp' })).toContainText('2026.12.12')
    const engine = page.locator('dd', { hasText: 'yt-dlp' }).getByRole('status')
    await expect(engine).toHaveText('Not checked for updates yet.')
    await page.getByRole('button', { name: 'Check now' }).click()
    await expect(page.getByRole('row', { name: 'Deno' })).toContainText(
      'Version 2.9.10 is available',
    )
    await expect(engine).toContainText('Last checked')
    const install = page.getByRole('button', { name: 'Install update' })
    await install.click()
    await expect(engine).toContainText('Up to date')
    await expect(install).toHaveCount(0)
    const goBack = page.getByRole('row', { name: 'Deno' }).getByRole('button')
    await expect(goBack).toHaveText('Use version 2.9.8')
    await goBack.click()
    await expect(install).toBeVisible()
  } finally {
    await app.close()
  }
})

test('changes to a preview of yt-dlp and back, and says why when it cannot', async () => {
  const app = await launchApp()
  try {
    const page = await app.firstWindow()
    await app.evaluate(({ ipcMain }) => {
      const answer = (channel: string, problem: string | null = null) => ({
        engines: [
          {
            name: 'yt-dlp',
            installed: channel === 'preview' ? '2026.12.22.232701' : '2026.12.12',
            update: null,
            previous: null,
          },
        ],
        channel,
        isChecking: false,
        checkedAt: null,
        problem,
      })
      const problem = "The yt-dlp preview did not pass Grabmux's test."
      const replies = [answer('stable', problem), answer('preview'), answer('stable')]
      const record = globalThis as { asked?: unknown[] }
      record.asked = []
      ipcMain.removeHandler('engines:get')
      ipcMain.handle('engines:get', () => answer('stable'))
      ipcMain.removeHandler('engines:use-channel')
      ipcMain.handle('engines:use-channel', (_event, input) => {
        record.asked!.push(input)
        return replies.shift()
      })
    })
    await openPage(page, 'Settings')
    const kinds = page.getByRole('radiogroup', { name: 'yt-dlp versions' })
    const stable = kinds.getByRole('radio', { name: 'Stable' })
    const preview = kinds.getByRole('radio', { name: 'Preview' })
    const engine = page.getByRole('row', { name: 'yt-dlp' })
    await expect(stable).toBeChecked()
    await kinds.getByText('Preview').click()
    await expect(page.getByText('did not pass')).toBeVisible()
    await expect(stable).toBeChecked()

    await kinds.getByText('Preview').click()
    await expect(engine).toContainText('2026.12.22.232701 (preview)')
    await expect(preview).toBeChecked()
    await kinds.getByText('Stable').click()
    await expect(engine).not.toContainText('preview')
    await expect(stable).toBeChecked()
    expect(await app.evaluate(() => (globalThis as { asked?: unknown[] }).asked)).toEqual([
      { channel: 'preview' },
      { channel: 'preview' },
      { channel: 'stable' },
    ])
  } finally {
    await app.close()
  }
})

test('waits for a check that is still running when Settings opens', async () => {
  const app = await launchApp()
  try {
    const page = await app.firstWindow()
    await app.evaluate(({ ipcMain }) => {
      const status = {
        engines: [],
        channel: 'stable',
        isChecking: true,
        checkedAt: null,
        problem: null,
      }
      ipcMain.removeHandler('engines:get')
      ipcMain.handle('engines:get', () => status)
      ipcMain.removeHandler('engines:check')
      ipcMain.handle('engines:check', async () => {
        await new Promise((resolve) => setTimeout(resolve, 700))
        return { ...status, isChecking: false, checkedAt: 1_798_000_000_000 }
      })
    })
    await openPage(page, 'Settings')
    await expect(page.getByText('Checking for updates')).toBeVisible()
    await expect(page.getByRole('status').first()).toContainText('Last checked')
  } finally {
    await app.close()
  }
})
