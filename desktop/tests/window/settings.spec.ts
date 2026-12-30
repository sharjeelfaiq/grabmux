import { mkdirSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { fakeDetails, linkOf, sampleVideo } from './fake-details'
import { launchApp, newProfile } from './launch'
import { pasteLink } from './paste'
import {
  answerPicker,
  button,
  changeFolder,
  closePanel,
  openSettings,
  option,
  saveFolder,
} from './screen'

const defaultQuality = (page: Page) => page.getByRole('combobox', { name: 'Default quality' })

test('changes the folder and the default quality, and keeps both after a restart', async () => {
  const profile = newProfile()
  const folder = join(profile, 'My videos')
  mkdirSync(folder)

  let app = await launchApp(profile)
  try {
    const page = await app.firstWindow()
    await answerPicker(app, folder)
    await changeFolder(page).click()
    await expect(saveFolder(page)).toContainText(folder)
    await answerPicker(app, null)
    await changeFolder(page).click()
    await expect(saveFolder(page)).toContainText(folder)

    await openSettings(page, 'Saving', 'Save to', 'Quality')
    await expect(page.getByRole('main')).toContainText(folder)
    await defaultQuality(page).selectOption('Plays anywhere')
  } finally {
    await app.close()
  }

  app = await launchApp(profile)
  try {
    const page = await app.firstWindow()
    await expect(saveFolder(page)).toContainText(folder)
    await fakeDetails(app, { sample_0001: { reply: { status: 'ok', video: sampleVideo } } })
    await pasteLink(page, linkOf('sample_0001'))
    await expect(page.getByRole('radio', { name: /^Plays anywhere/ })).toBeChecked()
    await closePanel(page)
    await openSettings(page, 'Saving', 'Save to', 'Quality')
    await expect(defaultQuality(page)).toHaveValue('compatible')

    await button(page, 'Use Downloads').click()
    await expect(page.getByRole('main')).not.toContainText(folder)
    await expect(button(page, 'Use Downloads')).toHaveCount(0)
  } finally {
    await app.close()
  }
})

test('writes details, chapters and covers into the files as the user wants', async () => {
  const app = await launchApp()
  try {
    const page = await app.firstWindow()
    await openSettings(page, 'Saving', 'Inside the file')
    const turn = (name: string) => page.getByRole('switch', { name })
    const cover = page.getByRole('combobox', { name: 'Cover of sound files' })
    await expect(turn('Details in the file')).toBeChecked()
    await turn('Details in the file').click()
    await expect(turn('Details in the file')).not.toBeChecked()
    await expect(turn('Chapters in the file')).toBeChecked()
    await turn('Chapters in the file').click()
    await expect(turn('Chapters in the file')).not.toBeChecked()
    await expect(cover).toHaveValue('whole')
    await cover.selectOption('Cut to a square')
    await expect(turn('Cover of videos')).not.toBeChecked()
    await turn('Cover of videos').click()
    await expect(turn('Cover of videos')).toBeChecked()
    await page.reload()
    await openSettings(page, 'Saving', 'Inside the file')
    await expect(turn('Details in the file')).not.toBeChecked()
    await expect(turn('Chapters in the file')).not.toBeChecked()
    await expect(cover).toHaveValue('square')
    await expect(turn('Cover of videos')).toBeChecked()
  } finally {
    await app.close()
  }
})

test('names and sorts files as the user wants, and shows how', async () => {
  const app = await launchApp()
  try {
    const page = await app.firstWindow()
    await openSettings(page, 'Saving', 'Names and folders')
    const main = page.getByRole('main')
    const turn = (name: string) => page.getByRole('switch', { name })
    await expect(main).toContainText('Example: Big Buck Bunny [aqz-KE-bpKQ].mp4')
    await expect(turn('Folder for each list')).toBeChecked()
    await page.getByRole('combobox', { name: 'File names' }).selectOption('Date and title')
    for (const name of ['ID in the file name', 'Folder for each site', 'Folder for each channel']) {
      await turn(name).click()
    }
    await page.getByRole('combobox', { name: 'Date of the file' }).selectOption('published')
    const example = 'Example: YouTube > Blender > 2014-11-10 Big Buck Bunny.mp4'
    await expect(main).toContainText(example)
    await page.reload()
    await openSettings(page, 'Saving', 'Names and folders')
    await expect(main).toContainText(example)
    await expect(page.getByRole('combobox', { name: 'Date of the file' })).toHaveValue('published')
  } finally {
    await app.close()
  }
})

test('starts with MP4 and keeps another default format after a restart', async () => {
  const profile = newProfile()
  const format = (page: Page, name: string) =>
    page.getByRole('radiogroup', { name: 'File type' }).getByRole('radio', { name })
  let app = await launchApp(profile)
  try {
    const page = await app.firstWindow()
    await openSettings(page, 'Saving', 'Quality')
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
    await expect(await option(page, 'File type')).toContainText('MKV')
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
    await changeFolder(page).click()
    await expect(saveFolder(page)).toContainText(folder)
    rmSync(folder, { recursive: true })
    await page.evaluate(() => window.dispatchEvent(new Event('focus')))
    const warning = page.getByText('This folder was not found. Choose another one.')
    await expect(warning).toBeVisible()
    await openSettings(page, 'Saving', 'Save to')
    await expect(warning).toBeVisible()

    await answerPicker(app, other)
    await changeFolder(page).click()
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
    await openSettings(page, 'App', 'Updates and versions')
    await expect(page.getByRole('row', { name: 'yt-dlp' })).toContainText('2026.12.12')
    const engine = page.getByRole('region', { name: 'Download engine' }).getByRole('status')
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
    await openSettings(page, 'App', 'Updates and versions')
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
    await openSettings(page, 'App', 'Updates and versions')
    await expect(page.getByText('Checking for updates')).toBeVisible()
    await expect(
      page.getByRole('region', { name: 'Download engine' }).getByRole('status'),
    ).toContainText('Last checked')
  } finally {
    await app.close()
  }
})
