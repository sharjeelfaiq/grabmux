import { execFile } from 'node:child_process'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { linkOf } from './fake-details'
import { fakeEngine } from './fake-engine'
import { launchApp, newProfile, projectRoot } from './launch'
import { linkField } from './paste'
import {
  button,
  closePanel,
  download,
  downloadButton,
  now,
  openSettings,
  panel,
  saveTo,
  stop,
  videoTitle,
} from './screen'

// The real window and backend. Only yt-dlp is replaced, so YouTube is never contacted.
const electronPath = createRequire(import.meta.url)('electron') as string
const addressOf = (id: string) => `grabmux://video/${id}`
let programs: string
let profile: string
let app: ElectronApplication
let page: Page
test.beforeAll(() => {
  programs = fakeEngine(join(newProfile(), 'engine'), {
    works_00001: { title: 'First video' },
    works_00002: { title: 'Second video' },
    slow_000001: { title: 'Slow video', readDelayMs: 1500 },
    hangs_00001: { title: 'Endless video', download: 'hang' },
  })
})
test.beforeEach(() => void (profile = newProfile()))
test.afterEach(() => app.close())

async function start(...args: string[]) {
  app = await launchApp(profile, args, programs)
  page = await app.firstWindow()
}
/** Starts Grabmux once more, the way Windows does for an address. */
const startAgain = (address: string) =>
  promisify(execFile)(electronPath, [projectRoot, `--user-data-dir=${profile}`, '--', address], {
    timeout: 15_000,
  })
const isMinimized = () =>
  app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.isMinimized())
/** Windows ignores the first request when the window has only just come back. */
const minimize = () =>
  expect
    .poll(() =>
      app.evaluate(({ BrowserWindow }) => {
        const [window] = BrowserWindow.getAllWindows()
        window!.minimize()
        return window!.isMinimized()
      }),
    )
    .toBe(true)
const nothingWasStarted = async () => {
  const { queue, settings } = await page.evaluate(async () => {
    const { grabmux } = window as unknown as {
      grabmux: { getQueue(): Promise<{ items: unknown[] }>; getSettings(): Promise<object> }
    }
    return { queue: await grabmux.getQueue(), settings: await grabmux.getSettings() }
  })
  expect(queue.items).toEqual([])
  expect(settings).toMatchObject({ noticeRead: false, defaultQuality: { kind: 'best' } })
  await expect(page.getByRole('progressbar')).toHaveCount(0)
}

test('opens with the video of an address, and downloads nothing', async () => {
  await start('--', addressOf('works_00001'))
  await expect(videoTitle(page)).toHaveText('First video')
  await expect(linkField(page)).toHaveValue(linkOf('works_00001'))
  await expect(downloadButton(page)).toBeEnabled()
  await expect(panel(page).getByRole('region', { name: 'Before you start' })).toBeVisible()
  await nothingWasStarted()
})

test('shows the video in the window that is already open', async () => {
  await start()
  await openSettings(page, 'App')
  await minimize()
  await startAgain(addressOf('works_00001'))
  await expect(videoTitle(page)).toHaveText('First video')
  expect(await isMinimized()).toBe(false)
  expect(app.windows()).toHaveLength(1)
  await nothingWasStarted()

  await startAgain(addressOf('works_00002'))
  await expect(videoTitle(page)).toHaveText('Second video')
})

test('a running download goes on', async () => {
  await start()
  await saveTo(app, page, newProfile())
  await download(page, 'hangs_00001')
  await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', /[1-9]/)

  await startAgain(addressOf('works_00001'))
  await expect(videoTitle(page)).toHaveText('First video')
  // While something is being saved, another video can only wait for its turn.
  await expect(button(page, 'Add to queue')).toBeEnabled()
  await expect(downloadButton(page)).toHaveCount(0)
  await closePanel(page)
  await expect(now(page)).toContainText('Endless video')
  await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', /[1-9]/)
  await stop(page, 'Endless video')
  await expect(page.getByRole('status')).toContainText('stopped')
})

test('shows only the newest of several addresses', async () => {
  await start('--', addressOf('slow_000001'))
  await expect(page.getByRole('dialog', { name: "Reading the video's details" })).toBeVisible()
  await app.evaluate(({ app }) => {
    for (const id of ['works_00001', 'works_00002']) {
      app.emit('second-instance', {}, ['Grabmux.exe', '--', `grabmux://video/${id}`])
    }
  })
  await expect(videoTitle(page)).toHaveText('Second video')
  await page.waitForTimeout(2000)
  await expect(videoTitle(page)).toHaveText('Second video')
})

test('opens the video of a link from any site', async () => {
  const post = 'https://www.tiktok.com/@someone/video/7300000000000000001'
  await start('--', `grabmux://open/${encodeURIComponent(`${post}?_r=1&share_id=7`)}`)
  await expect(linkField(page)).toHaveValue('https://www.tiktok.com/@/video/7300000000000000001')
  await expect(
    page.getByRole('region', { name: 'Video', exact: true }).or(page.getByRole('alert')),
  ).toBeVisible()
  await nothingWasStarted()
})

test('only comes to the front for any other address', async () => {
  await start('--', 'grabmux://video/tooshort')
  await expect(linkField(page)).toHaveValue('')
  for (const address of [
    'grabmux://video/works_00001?download=1',
    'grabmux://settings/',
    `grabmux://open/${encodeURIComponent('https://example.com/works_00001')}`,
    linkOf('works_00001'),
  ]) {
    await minimize()
    await startAgain(address)
    await expect.poll(isMinimized).toBe(false)
  }
  await expect(linkField(page)).toHaveValue('')
  await expect(page.getByRole('alert')).toHaveCount(0)
  await nothingWasStarted()
})
