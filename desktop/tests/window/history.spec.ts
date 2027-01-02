import { existsSync, readdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { linkOf } from './fake-details'
import { fakeEngine, type Behaviour } from './fake-engine'
import { launchApp, newProfile } from './launch'
import { pasteLink } from './paste'
import {
  menuLine,
  button,
  download,
  downloadButton,
  lastDownload,
  openPart,
  openSettings,
  panel,
  queueRows,
  savedTiles,
  saveTo,
  stop,
  useMenu,
} from './screen'

// The real window and backend. Only yt-dlp is replaced.
let engine: string
let programs: string
let profile: string
let folder: string
let app: ElectronApplication
let page: Page
test.beforeAll(() => {
  engine = join(newProfile(), 'engine')
  programs = fakeEngine(engine, videos)
})
const videos: Record<string, Behaviour> = {
  works_00001: { title: 'First video' },
  works_00002: { title: 'Second video' },
  hangs_00001: { title: 'Endless video', download: 'hang' },
  fails_00001: { title: 'Refused video', download: { error: 'ERROR: HTTP Error 403: Forbidden' } },
}
async function open() {
  app = await launchApp(profile, [], programs)
  page = await app.firstWindow()
  // Notes what Windows would open, and opens nothing.
  await app.evaluate(({ shell }) => {
    const record = globalThis as { opened?: string[] }
    record.opened = []
    shell.openPath = (file) => {
      record.opened!.push(`open ${file}`)
      return Promise.resolve('')
    }
    shell.showItemInFolder = (file) => void record.opened!.push(`show ${file}`)
  })
}
test.beforeEach(async () => {
  profile = newProfile()
  folder = newProfile()
  await open()
  await saveTo(app, page, folder)
})
test.afterEach(() => app.close())

const press = (name: string) => button(page, name).click()
const choose = (name: string) => menuLine(page, name).click()
const tiles = () => savedTiles(page)
const pathOf = (title: string, id: string) => join(folder, `${title} [${id}].mp4`)
const first = () => pathOf('First video', 'works_00001')
const start = () => page.getByRole('heading', { name: 'Save a video to this PC' })
const show = (name: string) =>
  page.getByRole('group', { name: 'Show' }).getByRole('button', { name })
/** What Windows was asked to open. */
const opened = () => app.evaluate(() => (globalThis as { opened?: string[] }).opened)
/** The user comes back from another program. */
const comeBack = () => page.evaluate(() => window.dispatchEvent(new Event('focus')))

async function save(id: string) {
  await download(page, id)
  await expect(lastDownload(page)).toContainText('Saved and checked')
  await press('Close')
  await openPart(page, 'Saved')
}

test('shows saved videos after a restart, and opens them', async () => {
  await expect(start()).toBeVisible()
  await save('works_00001')
  await save('works_00002')
  await app.close()
  await open()
  await expect(await tiles()).toContainText(['Second video', 'First video'])
  await expect((await tiles()).nth(1)).toContainText(/Best quality \(MP4\), \d/)
  await expect((await tiles()).nth(1)).toContainText('Today')
  await expect(page.getByText(/^2 files, /)).toBeVisible()
  await press('More: First video')
  await expect(page.getByText(first())).toBeVisible()
  await choose('Show in folder: First video')
  await press('More: First video')
  await choose('Open in another app: First video')
  await expect.poll(opened).toEqual([`show ${first()}`, `open ${first()}`])
})

test('drags a saved video into another program', async () => {
  await save('works_00001')
  // Notes what Windows would get, and starts no real drag.
  await app.evaluate(({ BrowserWindow }) => {
    const { webContents } = BrowserWindow.getAllWindows()[0]!
    webContents.startDrag = ({ file, icon }) =>
      void (globalThis as { opened?: string[] }).opened!.push(
        `drag ${file} ${typeof icon === 'string' || icon.isEmpty()}`,
      )
  })
  // The page waits half a second after a drag. On a slow PC, the test may need longer than that.
  await page.clock.install()
  await page.clock.pauseAt(Date.now() + 1000)
  await button(page, 'Watch: First video').dispatchEvent('dragstart')
  await expect.poll(opened).toEqual([`drag ${first()} false`])

  // The file came from Grabmux, so its own window does not take it for a list of links.
  const files = await page.evaluateHandle(() => {
    const data = new DataTransfer()
    data.items.add(new File(['x'], 'First video.mp4'))
    return data
  })
  const offer = page.getByText('Drop a text file with links')
  await page.locator('body').dispatchEvent('dragover', { dataTransfer: files })
  await expect(offer).toHaveCount(0)
  await page.clock.runFor(600)
  await page.locator('body').dispatchEvent('dragover', { dataTransfer: files })
  await expect(offer).toBeVisible()
})

test('keeps a small picture of each video on this PC', async () => {
  const picture = async () => (await tiles()).locator('img')
  await app.evaluate(({ net }) => {
    const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xd9])
    const headers = { 'content-type': 'image/jpeg' }
    net.fetch = () => Promise.resolve(new Response(jpeg, { headers }))
  })
  await save('works_00001')
  await expect(await picture()).toHaveAttribute('src', /^data:image\/jpeg;base64,/)
  // The next start has no internet, so the picture can only come from this PC.
  await app.close()
  await open()
  await expect(await picture()).toHaveAttribute('src', /^data:image\/jpeg;base64,/)
})

test('marks a missing file, and finds it again', async () => {
  await save('works_00001')
  await expect(button(page, 'Watch: First video')).toBeVisible()
  renameSync(first(), `${first()}.moved`)
  // The page does not know yet.
  await press('Watch: First video')
  await expect(page.getByRole('alert')).toContainText('The file was moved, renamed or deleted.')
  await expect(await tiles()).toContainText(['Missing'])
  await expect(button(page, 'Watch: First video')).toHaveCount(0)

  renameSync(`${first()}.moved`, first())
  await comeBack()
  await expect(button(page, 'Watch: First video')).toBeVisible()
  await expect(await tiles()).not.toContainText(['Missing'])
})

test('removes and clears only the list, never a video', async () => {
  await save('works_00001')
  await save('works_00002')
  await useMenu(page, 'Second video', 'Remove from list')
  await expect(await tiles()).toHaveCount(1)
  await expect(page.getByText('Removed from the history: Second video')).toBeVisible()
  await press('Undo')
  await expect(await tiles()).toContainText(['Second video', 'First video'])
  await useMenu(page, 'Second video', 'Remove from list')
  await expect(await tiles()).toHaveCount(1)
  expect(existsSync(pathOf('Second video', 'works_00002'))).toBe(true)

  await press('More: All saved videos')
  await choose('Clear history')
  const dialog = page.getByRole('dialog', { name: 'Clear the history?' })
  await dialog.getByRole('button', { name: 'Keep history' }).click()
  await expect(await tiles()).toHaveCount(1)
  await press('More: All saved videos')
  await choose('Clear history')
  await dialog.getByRole('button', { name: 'Clear history' }).click()
  await expect(start()).toBeVisible()
  await expect(page.getByText('Removed from the history: 2 videos')).toBeVisible()
  await press('Undo')
  await expect(await tiles()).toHaveCount(2)
  expect(readdirSync(folder)).toHaveLength(2)

  // Closing Grabmux ends the chance to have it back.
  await press('More: All saved videos')
  await choose('Clear history')
  await dialog.getByRole('button', { name: 'Clear history' }).click()
  await expect(button(page, 'Undo')).toBeVisible()
  await app.close()
  await open()
  await expect(start()).toBeVisible()
  await expect(button(page, 'Undo')).toHaveCount(0)
})

test('offers Undo until it is closed or another page is opened', async () => {
  await save('works_00001')
  await save('works_00002')
  const removed = page.getByText('Removed from the history: Second video')
  await useMenu(page, 'Second video', 'Remove from list')
  // Longer than the message of any system stays.
  await page.waitForTimeout(11_000)
  await expect(removed).toBeVisible()
  await press('Close')
  await expect(button(page, 'Undo')).toHaveCount(0)
  await expect(await tiles()).toHaveCount(1)

  await useMenu(page, 'First video', 'Remove from list')
  await expect(button(page, 'Undo')).toBeVisible()
  await openSettings(page, 'App')
  await expect(button(page, 'Undo')).toHaveCount(0)
})

test('lists only videos that were finished', async () => {
  await download(page, 'hangs_00001')
  await stop(page, 'Endless video')
  await expect(lastDownload(page)).toContainText('was stopped')
  await press('Close')
  await expect(start()).toBeVisible()
  await expect(await tiles()).toHaveCount(0)
})

test('shows only the videos or only the sound', async () => {
  await save('works_00001')
  await pasteLink(page, linkOf('works_00002'))
  await panel(page).getByRole('radio', { name: 'Audio only' }).check()
  await downloadButton(page).click()
  await expect(lastDownload(page)).toContainText('Saved and checked')
  await expect(await tiles()).toHaveCount(2)
  await show('Sound').click()
  await expect(await tiles()).toHaveCount(1)
  await expect(await tiles()).toContainText('Second video')
  await show('Videos').click()
  await expect(await tiles()).toHaveCount(1)
  await expect(await tiles()).toContainText('First video')
  await show('All').click()
  await expect(await tiles()).toHaveCount(2)
  // There is no such button before something has failed.
  await expect(show('Not saved')).toHaveCount(0)
})

test('downloads a video again in another quality, beside the first file', async () => {
  await save('works_00001')
  await useMenu(page, 'First video', 'Send', 'Copy link')
  await expect(await tiles()).toContainText(['Link copied'])
  const copied = await app.evaluate(({ clipboard }) => clipboard.readText())
  expect(copied).toBe(linkOf('works_00001'))
  // Coming back to Grabmux does not offer its own copy as a new link.
  await comeBack()
  await expect(await tiles()).toHaveCount(1)
  await expect(panel(page)).toHaveCount(0)

  renameSync(first(), `${first()}.moved`)
  await comeBack()
  await expect(await tiles()).toContainText(['Missing'])
  await useMenu(page, 'First video', 'Download again')
  const before = page.getByRole('region', { name: 'Saved before' })
  await expect(before).toContainText('You saved this video today')
  await expect(before).toContainText('Best quality (MP4)')
  await expect(before).toContainText('moved, renamed or deleted')
  renameSync(`${first()}.moved`, first())
  await panel(page).getByRole('radio', { name: 'Audio only' }).check()
  await downloadButton(page).click()
  await expect(lastDownload(page)).toContainText('Saved and checked')
  expect(readdirSync(folder)).toHaveLength(2)
})

test('keeps a failed video with its reason, until it is saved after all', async () => {
  await save('works_00001')
  await download(page, 'fails_00001')
  await expect(page.getByRole('alert')).toContainText('YouTube refused to send the video')
  await app.close()
  await open()
  await expect(await tiles()).toContainText([
    'Not saved: YouTube refused to send the video',
    'First video',
  ])
  await press('More: Refused video')
  await expect(menuLine(page, 'Download again: Refused video')).toHaveCount(0)
  await choose('Copy log: Refused video')
  await expect((await tiles()).first()).toContainText('The log was copied.')
  const log = await app.evaluate(({ clipboard }) => clipboard.readText())
  expect(log).toContain('HTTP Error 403')
  await page.keyboard.press('Escape')
  await show('Videos').click()
  await expect(await tiles()).toHaveCount(1)
  await show('Not saved').click()
  await expect(await tiles()).toContainText(['Refused video'])

  await press('Try again: Refused video')
  // It goes through the queue, and has its place there until it is saved or removed.
  await openPart(page, 'Downloading')
  await expect(queueRows(page)).toContainText('YouTube refused to send the video')
  await expect(button(page, 'Try again: Refused video')).toHaveCount(1)
  await expect(await tiles()).toHaveCount(1)

  const known = readFileSync(join(engine, 'videos.json'), 'utf8')
  writeFileSync(
    join(engine, 'videos.json'),
    JSON.stringify({ ...videos, fails_00001: { title: 'Refused video' } }),
  )
  try {
    await openPart(page, 'Downloading')
    await press('Try again: Refused video')
    // The one entry is a saved video now, and nothing is left to filter.
    await expect(await tiles()).toHaveCount(2)
    await expect(button(page, 'Watch: Refused video')).toBeVisible()
    await expect(show('Not saved')).toHaveCount(0)
  } finally {
    writeFileSync(join(engine, 'videos.json'), known)
  }
})
