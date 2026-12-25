import { existsSync, readdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { linkOf } from './fake-details'
import { fakeEngine, type Behaviour } from './fake-engine'
import { launchApp, newProfile } from './launch'
import { pasteLink } from './paste'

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
  await app.evaluate(({ dialog }, folder) => {
    dialog.showOpenDialog = () => Promise.resolve({ canceled: false, filePaths: [folder] })
  }, folder)
  await page.getByRole('button', { name: 'Change folder' }).click()
})
test.afterEach(() => app.close())

const openHistory = () =>
  page.getByRole('navigation').getByRole('button', { name: 'History' }).click()
const button = (name: string) => page.getByRole('button', { name, exact: true })
const rows = () => page.getByRole('region', { name: 'Videos in the history' }).getByRole('listitem')
const pathOf = (title: string, id: string) => join(folder, `${title} [${id}].mp4`)
const first = () => pathOf('First video', 'works_00001')

async function save(id: string) {
  await pasteLink(page, linkOf(id))
  await page.getByRole('contentinfo').getByRole('button', { name: 'Download' }).click()
  await expect(page.getByRole('status')).toContainText('Saved and checked')
  await button('Save another video').click()
}

test('lists saved videos after a restart, and opens them', async () => {
  await openHistory()
  await expect(page.getByRole('heading', { name: 'No saved videos in the list' })).toBeVisible()
  await button('Go to Download').click()
  await save('works_00001')
  await save('works_00002')
  await app.close()
  await open()
  await openHistory()
  await expect(rows()).toContainText(['Second video', 'First video'])
  await expect(rows().nth(1)).toContainText('Best quality (MP4)')
  await expect(page.getByRole('list', { name: 'Today' }).getByRole('listitem')).toHaveCount(2)
  const place = rows().nth(1).getByText(folder, { exact: true })
  await expect(place).toHaveAttribute('title', first())
  await button('Open file: First video').click()
  await button('More: First video').click()
  await button('Show in folder: First video').click()
  const opened = () => app.evaluate(() => (globalThis as { opened?: string[] }).opened)
  await expect.poll(opened).toEqual([`open ${first()}`, `show ${first()}`])
})

test('keeps a small picture of each video on this PC', async () => {
  const picture = () => rows().locator('img')
  await app.evaluate(({ net }) => {
    const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xd9])
    const headers = { 'content-type': 'image/jpeg' }
    net.fetch = () => Promise.resolve(new Response(jpeg, { headers }))
  })
  await save('works_00001')
  await openHistory()
  await expect(picture()).toHaveAttribute('src', /^data:image\/jpeg;base64,/)
  // The next start has no internet, so the picture can only come from this PC.
  await app.close()
  await open()
  await expect(page.getByRole('region', { name: 'Saved last' })).toContainText('First video')
  await button('Open file: First video').click()
  await expect
    .poll(() => app.evaluate(() => (globalThis as { opened?: string[] }).opened))
    .toEqual([`open ${first()}`])
  await openHistory()
  await expect(picture()).toHaveCount(1)
})

test('marks a missing file, and finds it again', async () => {
  await save('works_00001')
  await openHistory()
  await expect(button('Open file: First video')).toBeVisible()
  renameSync(first(), `${first()}.moved`)
  // The page does not know yet.
  await button('Open file: First video').click()
  await expect(page.getByRole('alert')).toContainText('The file was moved, renamed or deleted.')
  await expect(rows()).toContainText(['Missing'])
  await expect(button('Open file: First video')).toHaveCount(0)

  renameSync(`${first()}.moved`, first())
  await page.evaluate(() => window.dispatchEvent(new Event('focus')))
  await expect(button('Open file: First video')).toBeVisible()
  await expect(rows()).not.toContainText(['Missing'])
})

test('removes and clears only the list, never a video', async () => {
  await save('works_00001')
  await save('works_00002')
  await openHistory()
  await button('More: Second video').click()
  await button('Remove from list: Second video').click()
  await expect(rows()).toHaveCount(1)
  await expect(page.getByText('Removed from the history: Second video')).toBeVisible()
  await button('Undo').click()
  await expect(rows()).toContainText(['Second video', 'First video'])
  await button('More: Second video').click()
  await button('Remove from list: Second video').click()
  await expect(rows()).toHaveCount(1)
  expect(existsSync(pathOf('Second video', 'works_00002'))).toBe(true)

  await button('Clear history').click()
  const dialog = page.getByRole('dialog', { name: 'Clear the history?' })
  await dialog.getByRole('button', { name: 'Keep history' }).click()
  await expect(rows()).toHaveCount(1)
  await button('Clear history').click()
  await dialog.getByRole('button', { name: 'Clear history' }).click()
  await expect(page.getByRole('heading', { name: 'No saved videos in the list' })).toBeVisible()
  await expect(page.getByText('Removed from the history: 2 videos')).toBeVisible()
  await button('Undo').click()
  await expect(rows()).toHaveCount(2)
  expect(readdirSync(folder)).toHaveLength(2)

  // Closing Grabmux ends the chance to have it back.
  await button('Clear history').click()
  await dialog.getByRole('button', { name: 'Clear history' }).click()
  await expect(button('Undo')).toBeVisible()
  await app.close()
  await open()
  await openHistory()
  await expect(page.getByRole('heading', { name: 'No saved videos in the list' })).toBeVisible()
  await expect(button('Undo')).toHaveCount(0)
})

test('lists only videos that were finished', async () => {
  await pasteLink(page, linkOf('hangs_00001'))
  await page.getByRole('contentinfo').getByRole('button', { name: 'Download' }).click()
  await button('Cancel download').click()
  await button('Stop and delete files').click()
  await expect(page.getByRole('status')).toContainText('was stopped')
  await openHistory()
  await expect(page.getByRole('heading', { name: 'No saved videos in the list' })).toBeVisible()
})

test('downloads a video again in another quality, beside the first file', async () => {
  await save('works_00001')
  await openHistory()
  await button('More: First video').click()
  await button('Copy link: First video').click()
  await expect(rows()).toContainText(['Link copied'])
  const copied = await app.evaluate(({ clipboard }) => clipboard.readText())
  expect(copied).toBe(linkOf('works_00001'))
  // Coming back to Grabmux does not offer its own copy as a new link.
  await page.evaluate(() => window.dispatchEvent(new Event('focus')))
  await expect(page.getByRole('heading', { name: 'History' })).toBeVisible()

  renameSync(first(), `${first()}.moved`)
  await page.evaluate(() => window.dispatchEvent(new Event('focus')))
  await expect(rows()).toContainText(['Missing'])
  await button('Download again: First video').click()
  const before = page.getByRole('region', { name: 'Saved before' })
  await expect(before).toContainText('You saved this video today')
  await expect(before).toContainText('Best quality (MP4)')
  await expect(before).toContainText('moved, renamed or deleted')
  renameSync(`${first()}.moved`, first())
  await page.getByRole('radio', { name: /^Audio only/ }).check()
  await page.getByRole('contentinfo').getByRole('button', { name: 'Download' }).click()
  await expect(page.getByRole('status')).toContainText('Saved and checked')
  expect(readdirSync(folder)).toHaveLength(2)
})

test('asks before another video on the Download page goes away', async () => {
  await save('works_00001')
  await pasteLink(page, linkOf('works_00002'))
  await expect(page.getByRole('region', { name: 'Video' })).toContainText('Second video')
  await openHistory()
  await button('Download again: First video').click()
  const dialog = page.getByRole('dialog', { name: 'Open another video?' })
  await expect(dialog).toContainText('Second video')
  await dialog.getByRole('button', { name: 'Keep it open' }).click()
  await button('Download again: First video').click()
  await dialog.getByRole('button', { name: 'Open the other video' }).click()
  await expect(page.getByRole('region', { name: 'Video' })).toContainText('First video')
})

test('keeps a failed video with its reason, until it is saved after all', async () => {
  await save('works_00001')
  await pasteLink(page, linkOf('fails_00001'))
  await page.getByRole('contentinfo').getByRole('button', { name: 'Download' }).click()
  await expect(page.getByRole('alert')).toContainText('YouTube refused to send the video')
  await app.close()
  await open()
  await openHistory()
  await expect(rows()).toContainText([
    'Not saved: YouTube refused to send the video',
    'First video',
  ])
  await expect(button('Download again: Refused video')).toHaveCount(0)

  await button('More: Refused video').click()
  await button('Copy log: Refused video').click()
  await expect(rows().first()).toContainText('The log was copied.')
  const log = await app.evaluate(({ clipboard }) => clipboard.readText())
  expect(log).toContain('HTTP Error 403')
  await page.getByRole('radio', { name: 'Saved' }).check()
  await expect(rows()).toHaveCount(1)
  await page.getByRole('radio', { name: 'Failed' }).check()
  await expect(rows()).toContainText(['Refused video'])

  await button('Try again: Refused video').click()
  await expect(button('Try again: Refused video')).toBeVisible()
  await expect(rows()).toHaveCount(1)

  const known = readFileSync(join(engine, 'videos.json'), 'utf8')
  writeFileSync(
    join(engine, 'videos.json'),
    JSON.stringify({ ...videos, fails_00001: { title: 'Refused video' } }),
  )
  try {
    await button('Try again: Refused video').click()
    // The one entry is a saved video now, and nothing is left to filter.
    await expect(button('Open file: Refused video')).toBeVisible()
    await expect(rows()).toHaveCount(2)
    await expect(page.getByRole('radio', { name: 'Failed' })).toHaveCount(0)
  } finally {
    writeFileSync(join(engine, 'videos.json'), known)
  }
})
