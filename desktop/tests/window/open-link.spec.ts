import { execFile } from 'node:child_process'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { linkOf } from './fake-details'
import { fakeEngine } from './fake-engine'
import { launchApp, newProfile, projectRoot } from './launch'
import { linkField, pasteLink } from './paste'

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
const title = () => page.getByRole('region', { name: 'Video' }).getByRole('heading')
const button = (name: string) => page.getByRole('button', { name, exact: true })
const isMinimized = () =>
  app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.isMinimized())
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
  await expect(title()).toHaveText('First video')
  await expect(linkField(page)).toHaveValue(linkOf('works_00001'))
  await expect(button('Download').last()).toBeEnabled()
  await expect(page.getByRole('region', { name: 'Before you start' })).toBeVisible()
  await nothingWasStarted()
})

test('shows the video in the window that is already open', async () => {
  await start()
  await page.getByRole('navigation').getByRole('button', { name: 'Settings' }).click()
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.minimize())
  await expect.poll(isMinimized).toBe(true)
  await startAgain(addressOf('works_00001'))
  await expect(title()).toHaveText('First video')
  expect(await isMinimized()).toBe(false)
  expect(app.windows()).toHaveLength(1)
  await nothingWasStarted()

  await startAgain(addressOf('works_00002'))
  await expect(title()).toHaveText('Second video')
})

test('a running download goes on', async () => {
  await start()
  const folder = newProfile()
  await app.evaluate(({ dialog }, folder) => {
    dialog.showOpenDialog = () => Promise.resolve({ canceled: false, filePaths: [folder] })
  }, folder)
  await button('Change folder').click()
  await expect(page.getByRole('group', { name: 'Save folder' })).toContainText(folder)
  await pasteLink(page, linkOf('hangs_00001'))
  await page.getByRole('contentinfo').getByRole('button', { name: 'Download' }).click()
  await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', /[1-9]/)

  await startAgain(addressOf('works_00001'))
  await expect(title()).toHaveText('First video')
  const notice = page.getByRole('region', { name: 'Show download' })
  await expect(notice).toContainText('Downloading: Endless video')
  await expect(page.getByRole('contentinfo').getByRole('button', { name: 'Download' })).toHaveCount(
    0,
  )
  await notice.getByRole('button').click()
  await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', /[1-9]/)
  await button('Cancel download').click()
  await button('Stop and delete files').click()
  await expect(page.getByRole('status')).toContainText('stopped')
})

test('shows only the newest of several addresses', async () => {
  await start('--', addressOf('slow_000001'))
  await expect(page.getByRole('status')).toContainText("Reading the video's details")
  await app.evaluate(({ app }) => {
    for (const id of ['works_00001', 'works_00002']) {
      app.emit('second-instance', {}, ['Grabmux.exe', '--', `grabmux://video/${id}`])
    }
  })
  await expect(title()).toHaveText('Second video')
  await page.waitForTimeout(2000)
  await expect(title()).toHaveText('Second video')
})

test('opens the video of a link from any site', async () => {
  const post = 'https://www.tiktok.com/@someone/video/7300000000000000001'
  await start('--', `grabmux://open/${encodeURIComponent(`${post}?_r=1&share_id=7`)}`)
  await expect(linkField(page)).toHaveValue('https://www.tiktok.com/@/video/7300000000000000001')
  await expect(
    page.getByRole('region', { name: 'Video' }).or(page.getByRole('alert')),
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
    await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.minimize())
    await expect.poll(isMinimized).toBe(true)
    await startAgain(address)
    await expect.poll(isMinimized).toBe(false)
  }
  await expect(linkField(page)).toHaveValue('')
  await expect(page.getByRole('alert')).toHaveCount(0)
  await nothingWasStarted()
})
