import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import type { FailureKind } from '../../../shared/src/facts/problems/failures'
import { fakeDetails, linkOf, readCount, sampleVideo } from './fake-details'
import { launchApp } from './launch'
import { linkField, pasteLink } from './paste'
import { openReport } from './screen'

let app: ElectronApplication
let page: Page
test.beforeEach(async () => {
  app = await launchApp()
  page = await app.firstWindow()
})
test.afterEach(() => app.close())

const field = () => linkField(page)
const paste = (text: string) => pasteLink(page, text)

test('shows the loading state and then the video', async () => {
  await fakeDetails(app, {
    sample_0001: { reply: { status: 'ok', video: sampleVideo }, delay: 1500 },
  })
  await paste(linkOf('sample_0001'))
  await expect(page.getByRole('dialog', { name: "Reading the video's details" })).toBeVisible()
  await expect(page.getByRole('status')).toContainText('up to half a minute')
  const video = page.getByRole('region', { name: 'Video' })
  await expect(video.getByRole('heading')).toHaveText('A sample video')
  await expect(video).toContainText('Sample channel on YouTube')
  await expect(video).toContainText('10:35')
  await expect(video.locator('img').first()).toBeVisible()
  await expect(page.getByRole('status')).toHaveCount(0)
})

test('says at once why a link is rejected', async () => {
  await paste('https://www.facebook.com/blender')
  await expect(page.getByRole('alert')).toHaveText(
    'This link opens a profile or a page. Grabmux cannot read such lists of Facebook at the moment. Single videos work: open one and paste its link.',
  )
  await expect(field()).toHaveAttribute('aria-invalid', 'true')
  await paste('')
  await expect(page.getByRole('alert')).toHaveCount(0)
})

test('waits until a typed link is finished before complaining', async () => {
  await field().pressSequentially('https://vim')
  await expect(page.getByRole('alert')).toHaveCount(0)
  await page.keyboard.press('Enter')
  await expect(page.getByRole('alert')).toBeVisible()
})

test('shows only the newest of two links', async () => {
  const newer = { ...sampleVideo, id: 'sample_0002', title: 'The newer video' }
  await fakeDetails(app, {
    sample_0001: { reply: { status: 'ok', video: sampleVideo }, delay: 500 },
    sample_0002: { reply: { status: 'ok', video: newer }, delay: 50 },
  })
  await paste(linkOf('sample_0001'))
  await paste(linkOf('sample_0002'))
  const title = page.getByRole('region', { name: 'Video' }).getByRole('heading')
  await expect(title).toHaveText('The newer video')
  await page.waitForTimeout(700)
  await expect(title).toHaveText('The newer video')
})

test('explains a failure and offers one next step and the log', async () => {
  const failed = (kind: FailureKind) =>
    ({ reply: { status: 'failed', failure: { kind, log: 'x.log' } } }) as const
  await fakeDetails(app, { sample_0001: failed('network') })
  await app.evaluate(({ ipcMain }) => {
    const record = globalThis as { asked?: unknown[] }
    record.asked = []
    ipcMain.removeHandler('log:show')
    ipcMain.handle('log:show', (_event, input) => {
      record.asked!.push(input)
      return null
    })
  })
  await paste(linkOf('sample_0001'))
  const problem = page.getByRole('alert')
  await expect(problem).toContainText('YouTube could not be reached')
  await openReport(page)
  await problem.getByRole('button', { name: 'Open log' }).click()
  await problem.getByRole('button', { name: 'Copy log' }).click()
  await expect(problem.getByRole('status')).toHaveText('The log was copied.')
  expect(await app.evaluate(() => (globalThis as { asked?: unknown[] }).asked)).toEqual([
    { log: 'x.log', action: 'open' },
    { log: 'x.log', action: 'copy' },
  ])

  await fakeDetails(app, { sample_0001: { reply: { status: 'ok', video: sampleVideo } } })
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(page.getByRole('region', { name: 'Video' })).toBeVisible()
  expect(await readCount(app)).toBe(1)

  await fakeDetails(app, { sample_0003: failed('drm') })
  await paste(linkOf('sample_0003'))
  await expect(problem).toContainText('This video is copy-protected')
  await expect(page.getByRole('button', { name: /again/ })).toHaveCount(0)
  await page.getByRole('button', { name: 'Use another link' }).click()
  await expect(field()).toHaveValue('')
  await expect(field()).toBeFocused()
})

test('reads the clipboard when Paste is pressed', async () => {
  await fakeDetails(app, { sample_0001: { reply: { status: 'ok', video: sampleVideo } } })
  await app.evaluate(({ ipcMain }, link) => {
    ipcMain.removeHandler('clipboard:read')
    ipcMain.handle('clipboard:read', () => ` ${link}\n`)
  }, linkOf('sample_0001'))
  await page.getByRole('button', { name: 'Paste' }).click()
  await expect(field()).toHaveValue(linkOf('sample_0001'))
  await expect(page.getByRole('region', { name: 'Video' })).toBeVisible()
})

test('installs an engine update and tries exactly once more', async () => {
  const failed = (engineUpdate: 'available' | 'none') =>
    ({ status: 'failed', failure: { kind: 'extraction', log: null, engineUpdate } }) as const
  await fakeDetails(app, { sample_0001: { reply: failed('available') } })
  await paste(linkOf('sample_0001'))
  const problem = page.getByRole('alert')
  await expect(problem).toContainText('update is available')

  const answerInstall = (problem: string | null) =>
    app.evaluate(({ ipcMain }, problem) => {
      ipcMain.removeHandler('engines:install')
      ipcMain.handle('engines:install', () => ({ engines: [], checkedAt: null, problem }))
    }, problem)
  const install = page.getByRole('button', { name: 'Install update and try again' })
  await answerInstall("The yt-dlp update did not pass Grabmux's test.")
  await install.click()
  await expect(problem).toContainText('did not pass')
  expect(await readCount(app)).toBe(1)

  await answerInstall(null)
  await fakeDetails(app, { sample_0001: { reply: failed('none') } })
  await install.click()
  await expect(problem).toContainText('a fix is not available yet')
  await expect(install).toHaveCount(0)
  await page.waitForTimeout(300)
  expect(await readCount(app)).toBe(1)
})

test('offers a preview of the download engine once', async () => {
  const failed = (engineUpdate: 'preview' | 'preview-known') =>
    ({ status: 'failed', failure: { kind: 'extraction', log: null, engineUpdate } }) as const
  await fakeDetails(app, { sample_0001: { reply: failed('preview') } })
  await app.evaluate(({ ipcMain }) => {
    ipcMain.removeHandler('engines:use-channel')
    ipcMain.handle('engines:use-channel', (_event, input: { channel: string }) => ({
      engines: [],
      channel: input.channel,
      checkedAt: null,
      problem: input.channel === 'preview' ? null : 'Wrong channel',
    }))
  })
  await paste(linkOf('sample_0001'))
  const problem = page.getByRole('alert')
  await expect(problem).toContainText('A preview version of it has newer repairs')
  await expect(problem).toContainText('go back')

  await fakeDetails(app, { sample_0001: { reply: failed('preview-known') } })
  const install = page.getByRole('button', { name: 'Install preview and try again' })
  await install.click()
  await expect(page.getByRole('button', { name: 'Read the video again' })).toBeVisible()
  await expect(install).toHaveCount(0)
  await expect(problem).toContainText('in Settings')
  expect(await readCount(app)).toBe(1)
})

test('stops at the bot check and leaves the next try to the user', async () => {
  const failure = { kind: 'bot-check', log: null, engineUpdate: 'available' } as const
  await fakeDetails(app, { sample_0001: { reply: { status: 'failed', failure } } })
  await paste(linkOf('sample_0001'))
  const problem = page.getByRole('alert')
  await expect(problem).toContainText('YouTube asked for proof that you are not a bot')
  await problem.getByRole('button', { name: 'Other things to try' }).click()
  await expect(problem).toContainText('If you use a VPN, turn it off')
  await expect(problem).toContainText('may not help')
  await expect(page.getByRole('button', { name: /Install update/ })).toHaveCount(0)
  await page.waitForTimeout(500)
  expect(await readCount(app)).toBe(1)
})
