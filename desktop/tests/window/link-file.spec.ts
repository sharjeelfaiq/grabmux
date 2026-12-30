import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { fakeEngine } from './fake-engine'
import { launchApp, newProfile } from './launch'
import { button, download, openSettings, panel, queueRows, savedTiles, saveTo } from './screen'

// How a file is read is tested in shared/tests/saved/link-file.test.ts.
let app: ElectronApplication
let page: Page
let folder: string
test.beforeEach(async () => {
  folder = newProfile()
  const videos = { works_00001: { title: 'First video' } }
  app = await launchApp(newProfile(), [], fakeEngine(newProfile(), videos))
  page = await app.firstWindow()
  await saveTo(app, page, folder)
})
test.afterEach(() => app.close())

const link = (id: string) => `https://www.youtube.com/watch?v=${id}`
/** A file that the user chooses, or a place to save one. */
async function choose(name: string, content?: string | Buffer): Promise<string> {
  const file = join(folder, name)
  if (content !== undefined) writeFileSync(file, content)
  await app.evaluate(({ dialog }, file) => {
    dialog.showSaveDialog = () => Promise.resolve({ canceled: false, filePath: file })
    dialog.showOpenDialog = () => Promise.resolve({ canceled: false, filePaths: [file] })
  }, file)
  return file
}

test('says what is in a file before it adds a group, and saves the links again', async () => {
  await download(page, 'works_00001')
  await expect(await savedTiles(page)).toHaveCount(1)
  await openSettings(page, 'Lists', 'Links from a text file')
  await choose(
    'Birds of prey.txt',
    `# For the club\n${link('kites_00001')}\n${link('works_00001')}\n\n${link('kites_00002')}\n${link('kites_00001')}\nnot a link\n`,
  )
  await button(page, 'Open a file').click()
  const found = panel(page)
  await expect(found).toContainText('Birds of prey')
  await expect(found.getByRole('status')).toHaveText(
    'In this file: 2 new, 1 saved before, 1 repeated, 1 that cannot be used.',
  )
  await expect(found.getByRole('heading', { name: '2 videos for the queue' })).toBeVisible()
  await expect(found).toContainText('not a link')
  await found.getByRole('checkbox').click()
  await expect(button(page, 'Add 3 videos to queue')).toBeVisible()
  await found.getByRole('checkbox').click()
  await button(page, 'Add 2 videos to queue').click()
  await expect(queueRows(page).first()).toContainText('Birds of prey')

  // The same file again has nothing new.
  await openSettings(page, 'Lists', 'Links from a text file')
  await button(page, 'Open a file').click()
  await expect(found.getByRole('status')).toContainText('0 new, 1 saved before, 2 in the queue')
  await expect(button(page, 'Add 0 videos to queue')).toBeDisabled()
  await button(page, 'Close').last().click()

  await openSettings(page, 'Lists', 'Links from a text file')
  const queue = await choose('queue.txt')
  await button(page, 'Save the queue').click()
  await expect(page.getByText('Saved 2 links.')).toBeVisible()
  expect(readFileSync(queue, 'utf8')).toBe(`${link('kites_00001')}\n${link('kites_00002')}\n`)
  const history = await choose('history.txt')
  await button(page, 'Save the history').click()
  await expect(page.getByText('Saved 1 link.')).toBeVisible()
  expect(readFileSync(history, 'utf8')).toBe(`# First video\n${link('works_00001')}\n`)
})

test('takes a file that is dropped on the window, and refuses what is no list', async () => {
  const drop = (name: string, content: string, count = 1) =>
    page.evaluate(
      ({ name, content, count }) => {
        const dataTransfer = new DataTransfer()
        for (let i = 0; i < count; i++) dataTransfer.items.add(new File([content], name))
        const init = { dataTransfer, bubbles: true, cancelable: true }
        document.body.dispatchEvent(new DragEvent('dragover', init))
        document.body.dispatchEvent(new DragEvent('drop', init))
      },
      { name, content, count },
    )
  const problem = page.getByRole('alert')
  await drop('photo.png', '\x89PNG\0\0')
  await expect(problem).toContainText('This file is not a text.')
  await drop('long.txt', 'x'.repeat(1024 * 1024 + 1))
  await expect(problem).toContainText('This file is too large')
  await drop('a.txt', link('kites_00001'), 2)
  await expect(problem).toContainText('Drop one text file at a time.')
  await drop('Kites.txt', link('kites_00001'))
  await expect(panel(page)).toContainText('1 video for the queue')
  await expect(problem).toHaveCount(0)
  await button(page, 'Close').last().click()

  await openSettings(page, 'Lists', 'Links from a text file')
  await choose('large.txt', Buffer.alloc(1024 * 1024 + 1, 'x'))
  await button(page, 'Open a file').click()
  await expect(problem).toContainText('This file is too large')
})

test('adds up to 1,000 links at once, and the others after them', async () => {
  const links = Array.from({ length: 1002 }, (_, n) => link(`a${n}`.padEnd(11, '_')))
  await choose('Many.txt', links.join('\n'))
  await openSettings(page, 'Lists', 'Links from a text file')
  await button(page, 'Open a file').click()
  await expect(panel(page)).toContainText('And 900 more')
  await expect(panel(page)).toContainText('Open the file again for the other 2.')
  await button(page, 'Add 1000 videos to queue').click()
  await expect(queueRows(page).first()).toContainText('Many')
  await openSettings(page, 'Lists', 'Links from a text file')
  await button(page, 'Open a file').click()
  await expect(button(page, 'Add 2 videos to queue')).toBeEnabled()
})
