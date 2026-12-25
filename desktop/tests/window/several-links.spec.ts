import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { linkOf } from './fake-details'
import { fakeEngine } from './fake-engine'
import { launchApp, newProfile } from './launch'
import { linkField, pasteLink } from './paste'
import { button, download, panel, queueRows, savedTiles, saveTo, stop } from './screen'

// The real window and backend. Only yt-dlp is replaced, so YouTube is never contacted.
let programs: string
let app: ElectronApplication
let page: Page
test.beforeAll(() => {
  programs = fakeEngine(join(newProfile(), 'engine'), {
    works_00001: { title: 'First video' },
    works_00002: { title: 'Second video' },
    hangs_00001: { title: 'Endless video', download: 'hang' },
  })
})
test.beforeEach(async () => {
  app = await launchApp(newProfile(), [], programs)
  page = await app.firstWindow()
  await saveTo(app, page, newProfile())
})
test.afterEach(() => app.close())

const rows = () => queueRows(page)
const inList = (name: string) => page.getByRole('list', { name }).getByRole('listitem')

/** What Ctrl+V does with a text of several lines, without touching the real clipboard. */
async function pasteText(...lines: string[]): Promise<void> {
  const paste = () =>
    linkField(page).evaluate((input, text) => {
      // The first download gives the page another form, with a new field in another place.
      if (!input.isConnected) return false
      const clipboardData = new DataTransfer()
      clipboardData.setData('text/plain', text)
      input.focus()
      input.dispatchEvent(
        new ClipboardEvent('paste', { clipboardData, bubbles: true, cancelable: true }),
      )
      return true
    }, lines.join('\r\n'))
  await expect.poll(paste).toBe(true)
}

test('adds the usable links and names the others', async () => {
  const playlist = 'https://www.youtube.com/playlist?list=PL123'
  await pasteText(linkOf('works_00001'), playlist, linkOf('works_00002'), linkOf('works_00001'))
  await expect(page.getByRole('heading', { name: '2 videos for the queue' })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Pasted links' })).toContainText(
    'Best quality (MP4)',
  )
  await expect(inList('Videos to add')).toHaveText([linkOf('works_00001'), linkOf('works_00002')])
  await expect(inList('Links that cannot be used')).toContainText([/PL123.*opens a playlist/s])
  await expect(linkField(page)).toHaveValue('')

  await button(page, 'Add 2 videos to queue').click()
  await expect(page.getByRole('status')).toHaveText('Added to the queue: 2 videos')
  await expect(rows()).toContainText([linkOf('works_00001'), linkOf('works_00002')])
  await button(page, 'Start queue').click()
  // Newest first.
  await expect(savedTiles(page)).toContainText(['Second video', 'First video'])
})

test('reads a list with the Paste button, and does not add a waiting video again', async () => {
  const text = [linkOf('works_00001'), linkOf('works_00002')].join('\n')
  await app.evaluate(({ ipcMain }, text) => {
    ipcMain.removeHandler('clipboard:read')
    ipcMain.handle('clipboard:read', () => text)
  }, text)
  await button(page, 'Paste').click()
  await button(page, 'Add 2 videos to queue').click()
  await expect(panel(page)).toHaveCount(0)
  await button(page, 'Paste').click()
  await button(page, 'Add 2 videos to queue').click()
  await expect(page.getByRole('alert')).toHaveText('All of these videos are already in the queue.')

  await pasteText(linkOf('works_00002'), linkOf('hangs_00001'))
  await button(page, 'Add 2 videos to queue').click()
  await expect(page.getByRole('status')).toHaveText('Added to the queue: 1 video. Already there: 1')
})

test('treats one link as before, and offers nothing when no link is usable', async () => {
  await pasteText(linkOf('works_00001'), linkOf('works_00001'))
  await expect(panel(page)).toContainText('First video')

  await pasteText('https://www.youtube.com/@blender', 'https://example.org/1')
  await expect(page.getByRole('heading', { name: 'None of these links can be used' })).toBeVisible()
  await expect(inList('Links that cannot be used')).toHaveCount(2)
  await expect(page.getByRole('button', { name: /^Add/ })).toHaveCount(0)
  await pasteLink(page, linkOf('works_00002'))
  await expect(panel(page)).toContainText('Second video')
})

test('takes its turn after a download that is running', async () => {
  await download(page, 'hangs_00001')
  await pasteText(linkOf('works_00001'), linkOf('works_00002'))
  await button(page, 'Add 2 videos to queue').click()
  await expect(rows()).toContainText(['next', 'waiting'])

  await stop(page, 'Endless video')
  await expect(savedTiles(page)).toHaveCount(2)
})

test('fits the smallest window', async () => {
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.setSize(640, 440))
  const many = Array.from({ length: 30 }, (_, n) => linkOf(`video_${`${n}`.padStart(5, '0')}`))
  await pasteText(...many, `https://example.org/${'long'.repeat(60)}`)
  await expect(button(page, 'Add 30 videos to queue')).toBeInViewport({ ratio: 1 })
  const isTooWide = await panel(page).evaluate((panel) => panel.scrollWidth > panel.clientWidth)
  expect(isTooWide).toBe(false)
})
