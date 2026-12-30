import { mkdirSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { keepPlayers } from '@shared/backend/engines/additions/keep-player'
import { look } from '../engine/local-minute'
import { serveStreams, type LocalStreams } from '../engine/local-stream'
import { ffmpeg, ffprobe } from '../engine/local-video'
import { listen } from './heard'
import { launchApp, newProfile } from './launch'
import { pasteLink } from './paste'
import {
  button,
  lastDownload,
  leaveOptions,
  option,
  panel,
  queueButton,
  savedTiles,
  saveTo,
  unfold,
} from './screen'

// The real window, backend and programs, with a stream that runs on this PC.
// More about the recording itself is in tests/engine/live-streams.test.ts.
test.setTimeout(120_000)
const vendor = join(import.meta.dirname, '../../vendor')
const startStream = () => streams.open('kites', ['picture', 'sound'])
let streams: LocalStreams
let programs: string
test.beforeAll(async () => {
  const folder = join(newProfile(), 'stream')
  mkdirSync(folder, { recursive: true })
  streams = await serveStreams(folder)
  const keep = await keepPlayers({ cache: join(folder, 'cache'), plugins: join(folder, 'plugins') })
  const infoFile = join(folder, 'info.json')
  writeFileSync(infoFile, JSON.stringify(startStream()))
  const version = 'test'
  programs = JSON.stringify({
    ytDlp: {
      path: join(vendor, 'yt-dlp', 'yt-dlp.exe'),
      ...{ version, keep, leadingArgs: ['--load-info-json', infoFile] },
    },
    js: { path: join(vendor, 'deno', 'deno.exe'), version },
    ffmpeg: { path: ffmpeg, version },
    ffprobe: { path: ffprobe, version },
  })
})
test.afterAll(() => {
  streams.server.closeAllConnections()
  streams.server.close()
})

let profile: string
let folder: string
let app: ElectronApplication
let page: Page
async function open() {
  app = await launchApp(profile, [], programs)
  page = await app.firstWindow()
}
test.beforeEach(async () => {
  // It has enough for 45 seconds, which is less than all tests need on a slow PC.
  startStream()
  profile = newProfile()
  folder = newProfile()
  await open()
  await saveTo(app, page, folder)
})
test.afterEach(() => app.close().catch(() => undefined))

/** yt-dlp writes the time behind the title of a stream, which tells its recordings apart. */
const FILE = expect.stringMatching(/^A stream \d{4}-\d\d-\d\d .*\[localvid_01\]\.mp4$/) as unknown
const recording = () => page.getByRole('region', { name: 'Recording now' })
const recordButton = () => button(page, 'Record from now')
/** Until a few seconds of the stream are there. */
async function record() {
  await pasteLink(page, 'https://www.youtube.com/live/localvid_01')
  await recordButton().click({ timeout: 40_000 })
  await expect(recording()).toContainText(/Recording, .* so far/, { timeout: 40_000 })
  await expect(recording().getByRole('progressbar')).toHaveText(/^0:0[3-9]|^0:[1-5]/, {
    timeout: 40_000,
  })
}
/** Playwright starts the app through another program, so its own process id is the wrong one. */
const end = async () => process.kill(await app.evaluate(() => process.pid), 'SIGKILL')

test('records a running stream until the user ends it', async () => {
  const heard = await listen(page)
  await pasteLink(page, 'https://www.youtube.com/live/localvid_01')
  await expect(panel(page)).toContainText('Live now', { timeout: 40_000 })
  await expect(panel(page).getByRole('radio', { name: /^Best, 180p/ })).toBeVisible()
  await expect(panel(page)).toContainText('429 MB an hour')
  await expect(queueButton(page)).toHaveCount(0)
  for (const name of ['Only a part', 'Subtitles', 'File type', 'Extra files'])
    await expect(await option(page, name)).toHaveCount(0)
  await leaveOptions(page)
  const stops = panel(page).getByRole('combobox', { name: 'Stop recording' })
  await expect(stops).toHaveValue('')
  await stops.selectOption('After 1 hour')
  await record()
  await expect(recording().getByRole('progressbar')).not.toHaveAttribute('aria-valuenow')
  await recording().getByRole('button', { name: 'Stop and save' }).click()
  await expect(lastDownload(page)).toContainText('Saved and checked', { timeout: 40_000 })
  await expect(await savedTiles(page)).toHaveCount(1)
  await expect.poll(heard).toEqual(['saved'])
  const files = readdirSync(folder)
  expect(files).toEqual([FILE])
  const { codecs, seconds } = look(join(folder, files[0]!))
  expect(codecs).toEqual(['h264', 'aac'])
  expect(seconds).toBeGreaterThanOrEqual(3)
})

test('asks before a recording is thrown away', async () => {
  await record()
  await recording()
    .getByRole('button', { name: /^Cancel: A stream/ })
    .click()
  const question = page.getByRole('dialog', { name: 'Delete this recording?' })
  await question.getByRole('button', { name: 'Keep recording' }).click()
  await expect(recording()).toBeVisible()
  await recording()
    .getByRole('button', { name: /^Cancel: A stream/ })
    .click()
  await question.getByRole('button', { name: 'Stop and delete' }).click()
  await expect(lastDownload(page)).toContainText('Nothing was saved')
  await expect(lastDownload(page).getByRole('button')).toHaveText(['Close'])
  expect(readdirSync(folder)).toEqual([])
})

test('saves what was recorded before a crash', async () => {
  await record()
  await end()
  // Windows needs a moment to end the old copy. Until then a new one closes itself.
  await expect(open).toPass({ timeout: 20_000 })
  const unfinished = await unfold(page, 'Unfinished downloads')
  await expect(unfinished).toContainText('A stream')
  await unfinished.getByRole('button', { name: /^Save recording: A stream/ }).click()
  await expect(lastDownload(page)).toContainText('Saved and checked', { timeout: 60_000 })
  await expect(unfinished).toHaveCount(0)
  // The folder with the pieces is deleted a moment later on a slow drive.
  await expect.poll(() => readdirSync(folder)).toEqual([FILE])
})

test('saves the recording before Grabmux closes', async () => {
  await app.evaluate(({ dialog }) => {
    // What the question says is in tests/unit/window/close-guard.test.ts.
    dialog.showMessageBox = () => Promise.resolve({ response: 1, checkboxChecked: false })
  })
  await record()
  const closed = app.waitForEvent('close')
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.close())
  await closed
  expect(readdirSync(folder)).toEqual([FILE])
  await open()
  await expect(await savedTiles(page)).toHaveCount(1)
})
