import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { linkOf } from './fake-details'
import { fakeEngine } from './fake-engine'
import { launchApp, newProfile } from './launch'
import { linkField, pasteLink } from './paste'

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
  const folder = newProfile()
  app = await launchApp(newProfile(), [], programs)
  page = await app.firstWindow()
  await app.evaluate(({ dialog }, folder) => {
    dialog.showOpenDialog = () => Promise.resolve({ canceled: false, filePaths: [folder] })
  }, folder)
  await button('Change folder').click()
  await expect(page.getByRole('group', { name: 'Save folder' })).toContainText(folder)
})
test.afterEach(() => app.close())

const button = (name: string) => page.getByRole('button', { name, exact: true })
const rows = () => page.getByRole('list', { name: 'Videos in the queue' }).getByRole('listitem')
const inList = (name: string) => page.getByRole('list', { name }).getByRole('listitem')

/** What Ctrl+V does with a text of several lines, without touching the real clipboard. */
const pasteText = (...lines: string[]) =>
  linkField(page).evaluate((input, text) => {
    const clipboardData = new DataTransfer()
    clipboardData.setData('text/plain', text)
    input.focus()
    input.dispatchEvent(
      new ClipboardEvent('paste', { clipboardData, bubbles: true, cancelable: true }),
    )
  }, lines.join('\r\n'))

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

  await button('Add 2 videos to queue').click()
  await expect(page.getByRole('status')).toHaveText('Added to the queue: 2 videos')
  await button('Show queue').click()
  await expect(rows()).toContainText([linkOf('works_00001'), linkOf('works_00002')])
  await button('Start queue').click()
  await expect(rows()).toContainText(['First video', 'Second video'])
  await expect(rows().nth(1)).toContainText('saved and checked')
})

test('reads a list with the Paste button, and does not add a waiting video again', async () => {
  const text = [linkOf('works_00001'), linkOf('works_00002')].join('\n')
  await app.evaluate(({ ipcMain }, text) => {
    ipcMain.removeHandler('clipboard:read')
    ipcMain.handle('clipboard:read', () => text)
  }, text)
  await button('Paste link').click()
  await button('Add 2 videos to queue').click()
  await button('Paste link').click()
  await button('Add 2 videos to queue').click()
  await expect(page.getByRole('alert')).toHaveText('All of these videos are already in the queue.')

  await pasteText(linkOf('works_00002'), linkOf('hangs_00001'))
  await button('Add 2 videos to queue').click()
  await expect(page.getByRole('status')).toHaveText('Added to the queue: 1 video. Already there: 1')
})

test('treats one link as before, and offers nothing when no link is usable', async () => {
  await pasteText(linkOf('works_00001'), linkOf('works_00001'))
  await expect(page.getByRole('region', { name: 'Video' })).toContainText('First video')

  await pasteText('https://www.youtube.com/@blender', 'https://vimeo.com/1')
  await expect(page.getByRole('heading', { name: 'None of these links can be used' })).toBeVisible()
  await expect(inList('Links that cannot be used')).toHaveCount(2)
  await expect(page.getByRole('button', { name: /^Add/ })).toHaveCount(0)
  await pasteLink(page, linkOf('works_00002'))
  await expect(page.getByRole('region', { name: 'Video' })).toContainText('Second video')
})

test('takes its turn after a download that is running', async () => {
  await pasteLink(page, linkOf('hangs_00001'))
  await page.getByRole('contentinfo').getByRole('button', { name: 'Download' }).click()
  await button('Add another video').click()
  await pasteText(linkOf('works_00001'), linkOf('works_00002'))
  await button('Add 2 videos to queue').click()
  await button('Show queue').click()
  await expect(rows().first()).toContainText('getting ready')
  await expect(rows().nth(1)).toContainText('next')

  await page.getByRole('navigation').getByRole('button', { name: 'Download' }).click()
  await button('Show download').click()
  await button('Cancel download').click()
  await button('Stop and delete files').click()
  await page
    .getByRole('navigation')
    .getByRole('button', { name: /^Queue/ })
    .click()
  await expect(rows().nth(1)).toContainText('saved and checked')
})

test('fits the smallest window', async () => {
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.setSize(640, 440))
  const many = Array.from({ length: 30 }, (_, n) => linkOf(`video_${`${n}`.padStart(5, '0')}`))
  await pasteText(...many, `https://example.org/${'long'.repeat(60)}`)
  await expect(button('Add 30 videos to queue')).toBeInViewport({ ratio: 1 })
  const isTooWide = await page
    .getByRole('main')
    .evaluate((main) => main.scrollWidth > main.clientWidth)
  expect(isTooWide).toBe(false)
})
