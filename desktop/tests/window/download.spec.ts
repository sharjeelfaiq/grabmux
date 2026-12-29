import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import type { DownloadEvent, Progress } from '../../../shared/src/api'
import { fakeDetails, fakeStart, sampleVideo, startedDownloads } from './fake-details'
import { launchApp } from './launch'
import {
  menuLine,
  button,
  download,
  downloadButton,
  now,
  openSettings,
  stop,
  partButton,
  problemOf,
} from './screen'

let app: ElectronApplication
let page: Page
test.beforeEach(async () => {
  app = await launchApp()
  page = await app.firstWindow()
  await fakeDetails(app, { sample_0001: { reply: { status: 'ok', video: sampleVideo } } })
  await fakeStart(app, { ok: true, jobId: 'job', warnings: [] })
  // Remembers what the page asks for and answers like the real backend.
  await app.evaluate(({ ipcMain, BrowserWindow }) => {
    const record = globalThis as { asked?: unknown[] }
    record.asked = []
    ipcMain.removeHandler('download:cancel')
    ipcMain.handle('download:cancel', (event, input: { jobId: string }) => {
      record.asked!.push(input)
      BrowserWindow.fromWebContents(event.sender)!.webContents.send('download:event', {
        type: 'cancelled',
        jobId: input.jobId,
      })
      return null
    })
    ipcMain.removeHandler('download:open')
    ipcMain.handle('download:open', (_event, input: { action: string }) => {
      record.asked!.push(input)
      return input.action === 'open' ? null : 'The file was moved, renamed or deleted.'
    })
  })
  await download(page, 'sample_0001')
})
test.afterEach(() => app.close())

const send = (event: DownloadEvent) =>
  app.evaluate(
    ({ BrowserWindow }, event) =>
      BrowserWindow.getAllWindows()[0]!.webContents.send('download:event', event),
    event,
  )
const report = (progress: Progress) => send({ type: 'progress', jobId: 'job', progress })
const asked = () => app.evaluate(() => (globalThis as { asked?: unknown[] }).asked)

test('shows percent, speed, time left and the current step', async () => {
  const bar = page.getByRole('progressbar')
  await expect(bar).toHaveAttribute('aria-valuenow', '0')
  await button(page, 'Details').click()
  const bytesPerSecond = 6.2 * 1024 ** 2
  await report({ step: 'video', percent: 42.7, bytesPerSecond, secondsLeft: 65 })
  await expect(bar).toHaveAttribute('aria-valuenow', '42')
  await expect(now(page)).toContainText('42%')
  await expect(now(page)).toContainText('6.2 MB per second')
  await expect(now(page)).toContainText('about 2 min left')
  await expect(now(page)).toContainText('Downloading the video')

  // Another job's report must not show up here.
  const other = { step: 'audio', percent: 90, bytesPerSecond, secondsLeft: 1 } as const
  await send({ type: 'progress', jobId: 'other', progress: other })
  await report({ step: 'merging', percent: 96, bytesPerSecond: null, secondsLeft: null })
  await expect(now(page)).toContainText('96%')
  await expect(now(page)).toContainText('Joining picture and sound')
  const waiting = { bytesPerSecond: null, secondsLeft: null, retry: { attempt: 2, of: 3 } }
  await report({ step: 'video', percent: 60, ...waiting })
  await expect(now(page)).toContainText('Trying again (2 of 3)')
  await expect(now(page)).toContainText('60%')
  await report({ step: 'video', percent: null, bytesPerSecond, secondsLeft: null })
  await expect(now(page)).not.toContainText('Trying again')
  await expect(now(page)).toContainText('Size unknown')
})

test('opens the finished file, and says when it is gone', async () => {
  await send({ type: 'finished', jobId: 'job', file: 'D:\\Videos\\A sample video.mkv', bytes: 5e8 })
  const result = page.getByRole('status')
  await expect(result).toContainText('Saved and checked')
  await button(page, 'More: A sample video').click()
  await expect(page.getByText('D:\\Videos\\A sample video.mkv')).toBeVisible()
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Open file' }).click()
  await button(page, 'More: A sample video').click()
  await menuLine(page, 'Show in folder').click()
  await expect(page.getByRole('alert')).toHaveText('The file was moved, renamed or deleted.')
  expect(await asked()).toEqual([
    { jobId: 'job', action: 'open' },
    { jobId: 'job', action: 'show' },
  ])
  await button(page, 'Close').click()
  await expect(page.getByLabel('Video link')).toHaveValue('')
  await expect(page.getByLabel('Video link')).toBeFocused()
})

test('asks before it cancels', async () => {
  const cancel = button(page, 'Cancel: A sample video')
  const dialog = page.getByRole('dialog', { name: 'Stop this download?' })
  await cancel.click()
  await expect(dialog.getByRole('button', { name: 'Keep downloading' })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  expect(await asked()).toEqual([])

  await cancel.click()
  await dialog.getByRole('button', { name: 'Stop and delete files' }).click()
  await expect(page.getByRole('status')).toContainText('the unfinished files were deleted')
  expect(await asked()).toEqual([{ jobId: 'job', keepPartialFiles: false }])
  await button(page, 'Show the video again').click()
  await expect(downloadButton(page)).toBeEnabled()
})

test('says when the original sound was saved instead of an MP3', async () => {
  const file = 'D:\\Videos\\A sample video.webm'
  await send({
    type: 'finished',
    jobId: 'job',
    file,
    bytes: 5e6,
    notes: ['original-sound', 'no-details'],
  })
  await expect(page.getByRole('status')).toContainText('Grabmux saved the original sound')
  await expect(page.getByRole('status')).toContainText('could not be written into the file')
})

test('can keep the unfinished files', async () => {
  await stop(page, 'A sample video', 'Stop and keep files')
  await expect(page.getByRole('status')).toContainText('still in the save folder')
  expect(await asked()).toEqual([{ jobId: 'job', keepPartialFiles: true }])
})

test('pauses for a full drive and continues in another folder', async () => {
  await app.evaluate(({ ipcMain }) => {
    ipcMain.removeHandler('folder:choose')
    ipcMain.handle('folder:choose', () => ({
      saveFolder: 'E:\\Videos',
      defaultQuality: { kind: 'best' },
      saveFolderFound: true,
      saveFolderIsUsual: false,
    }))
  })
  const failure = { kind: 'disk-full', log: null } as const
  await send({ type: 'failed', jobId: 'job', failure, canResume: true, canMergeAgain: false })
  const problem = problemOf(page)
  await expect(problem).toContainText('The download is paused')
  await problem.getByRole('button', { name: 'Change folder' }).click()
  await expect(problem).toContainText('E:\\Videos')
  await problem.getByRole('button', { name: 'Continue download' }).click()
  await expect(page.getByRole('progressbar')).toBeVisible()
  expect(await startedDownloads(app)).toHaveLength(2)
})

test('keeps following the download from other pages', async () => {
  await openSettings(page, 'App')
  await report({ step: 'audio', percent: 80, bytesPerSecond: null, secondsLeft: 65 })
  const running = partButton(page, 'Downloading')
  await expect(running).toHaveAccessibleName('Downloading, 80%, about 2 min left')
  await expect(running).toContainText('80%')
  await running.click()
  await expect(running).toHaveAttribute('aria-current', 'page')
  await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '80')
  await send({
    type: 'failed',
    jobId: 'job',
    failure: { kind: 'merge', log: null },
    canResume: false,
    canMergeAgain: false,
  })
  await expect(page.getByRole('alert')).toContainText('could not be joined')
  await expect(page.getByRole('button', { name: 'Open log' })).toHaveCount(0)
  // The other way on: the same video with other choices.
  await button(page, 'Choose another quality').click()
  await expect(downloadButton(page)).toBeEnabled()
  await downloadButton(page).click()
  await expect(page.getByRole('progressbar')).toBeVisible()
})

test('offers to merge again or to delete the files', async () => {
  await app.evaluate(({ ipcMain }) => {
    const record = globalThis as { asked?: unknown[] }
    ipcMain.removeHandler('download:merge-again')
    ipcMain.handle('download:merge-again', (_event, input) => {
      record.asked!.push(input)
      return { ok: true, jobId: 'second', warnings: [] }
    })
    ipcMain.removeHandler('download:delete-files')
    ipcMain.handle('download:delete-files', (_event, input) => {
      record.asked!.push(input)
      return null
    })
  })
  const failed = { type: 'failed', failure: { kind: 'merge', log: null } } as const
  const kept = { canResume: false, canMergeAgain: true }
  await send({ ...failed, ...kept, jobId: 'job' })
  await page.getByRole('button', { name: 'Merge again' }).click()
  await expect(page.getByRole('progressbar')).toBeVisible()
  await send({ ...failed, ...kept, jobId: 'second' })
  await page.getByRole('button', { name: 'Delete the files' }).click()
  await expect(page.getByRole('status')).toHaveText('The downloaded files were deleted.')
  expect(await asked()).toEqual([{ jobId: 'job' }, { jobId: 'second' }])
})
