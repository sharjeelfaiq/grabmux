import { readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { FAILURES } from '../../../shared/src/failures'
import errors from '../samples/errors.json' with { type: 'json' }
import { linkOf } from './fake-details'
import { fakeEngine, sampleText, type Behaviour } from './fake-engine'
import { launchApp, newProfile } from './launch'
import { linkField, pasteLink } from './paste'

// The real window and backend. Only yt-dlp is replaced, so YouTube is never contacted.
const refused = errors.find(({ kind }) => kind === 'private')!.output
const known: Record<string, Behaviour> = {
  works_00001: { title: 'First video' },
  works_00002: { title: 'Second video' },
  works_00003: { title: 'Third video' },
  refused_001: { title: 'Refused video', download: { error: refused } },
  blocked_001: { title: 'Blocked video', download: { error: sampleText('bot-check.txt') } },
  broken_0001: { title: 'Broken video', download: { error: 'ERROR: something new' } },
  hangs_00001: { title: 'Endless video', download: 'hang' },
  later_00001: { title: 'Slow video', readDelayMs: 3000 },
}
let programs: string
let engine: string
let profile: string
let folder: string
let app: ElectronApplication
let page: Page
test.beforeAll(() => {
  engine = join(newProfile(), 'engine')
  programs = fakeEngine(engine, known)
})
test.beforeEach(async () => {
  profile = newProfile()
  folder = newProfile()
  await open()
  await app.evaluate(({ dialog }, folder) => {
    dialog.showOpenDialog = () => Promise.resolve({ canceled: false, filePaths: [folder] })
  }, folder)
  await page.getByRole('button', { name: 'Change folder' }).click()
  await expect(page.getByRole('group', { name: 'Save folder' })).toContainText(folder)
})
test.afterEach(() => app.close())

async function open() {
  app = await launchApp(profile, [], programs)
  page = await app.firstWindow()
}
const openPage = (name: RegExp) =>
  page.getByRole('navigation').getByRole('button', { name }).click()
const button = (name: string) => page.getByRole('button', { name, exact: true })
const rows = () => page.getByRole('list', { name: 'Videos in the queue' }).getByRole('listitem')
const titles = () => rows().locator('p:first-child').allInnerTexts()
const videos = () => readdirSync(folder).filter((name) => name.endsWith('.mp4'))

async function add(...ids: string[]) {
  for (const id of ids) {
    await pasteLink(page, linkOf(id))
    await button('Add to queue').click()
    await expect(page.getByRole('status')).toContainText('Added to the queue')
    await expect(linkField(page)).toHaveValue('')
  }
}

test('shows, moves and removes waiting videos, and saves the rest in order', async () => {
  await openPage(/^Queue/)
  await expect(page.getByRole('heading', { name: 'The queue is empty' })).toBeVisible()
  await button('Go to Download').click()

  await pasteLink(page, linkOf('works_00001'))
  await page.getByRole('radio', { name: /Audio only/ }).check()
  await button('Add to queue').click()
  await add('refused_001', 'works_00002', 'works_00003')
  await openPage(/^Queue \(4\)/)
  await expect(rows().first()).toContainText('Audio only, next')
  await expect(button('Move up: First video')).toBeDisabled()
  await expect(button('Move down: Third video')).toBeDisabled()

  await button('Move up: Third video').click()
  await expect.poll(titles).toEqual(['First video', 'Refused video', 'Third video', 'Second video'])
  // The keyboard stays on the same button of the same video.
  await expect(button('Move up: Third video')).toBeFocused()
  await button('Remove: Second video').click()
  await expect(rows()).toHaveCount(3)

  await button('Start queue').click()
  await expect(rows().nth(2)).toContainText('saved and checked')
  await expect(rows().nth(0)).toContainText('saved and checked')
  await expect(rows().nth(1)).toContainText(FAILURES.private.title)
  await expect(page.getByRole('navigation').getByRole('button', { name: /\(/ })).toHaveCount(0)
  expect(videos()).toHaveLength(1)
  await button('Remove: Refused video').click()
  await expect(rows()).toHaveCount(2)
})

test('adds a video while another one is being downloaded', async () => {
  await pasteLink(page, linkOf('hangs_00001'))
  await page.getByRole('contentinfo').getByRole('button', { name: 'Download' }).click()
  await button('Add another video').click()
  await expect(page.getByRole('region', { name: 'Show download' })).toContainText(
    'Downloading: Endless video',
  )
  await expect(linkField(page)).toHaveValue('')
  await pasteLink(page, linkOf('works_00001'))
  await expect(button('Add to queue')).toBeEnabled()
  await expect(page.getByRole('contentinfo').getByRole('button', { name: 'Download' })).toHaveCount(
    0,
  )
  await button('Add to queue').click()
  await button('Show queue').click()
  await expect(rows()).toContainText(['First video'])
  await expect(rows()).toContainText(['getting ready'])

  // The first download is stopped, so it is the turn of the queue.
  await openPage(/^Download$/)
  await button('Show download').click()
  await button('Cancel download').click()
  await button('Stop and delete files').click()
  await expect(page.getByRole('region', { name: 'Video' })).toContainText('Endless video')
  await openPage(/^Queue/)
  await expect(rows()).toContainText(['saved and checked'])
})

test('cancels the current video without stopping the queue', async () => {
  await add('hangs_00001', 'works_00001')
  await openPage(/^Queue/)
  await button('Start queue').click()
  await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', /[1-9]/)
  await expect(button('Start queue')).toHaveCount(0)
  await button('Cancel: Endless video').click()
  await button('Stop and delete files').click()
  await expect(rows()).toHaveCount(1)
  await expect(rows()).toContainText(['saved and checked'])
  expect(readdirSync(folder)).toHaveLength(1)
})

test('explains why the queue stopped at the bot check', async () => {
  await add('works_00001', 'blocked_001', 'works_00002')
  await openPage(/^Queue/)
  await button('Start queue').click()
  const problem = page.getByRole('alert')
  await expect(problem).toContainText(FAILURES['bot-check'].title)
  await expect(problem).toContainText('The queue stopped')
  await expect(problem.getByRole('button', { name: 'Open log' })).toBeVisible()
  await expect(rows().nth(0)).toContainText('saved and checked')
  await expect(rows().nth(1)).toContainText('next')
  await expect(rows().nth(2)).toContainText('waiting')
  expect(videos()).toHaveLength(1)

  await openPage(/^Download$/)
  await expect(page.getByRole('region', { name: 'Show queue' })).toContainText('The queue stopped')
  await button('Show queue').click()
  await button('Remove: Blocked video').click()
  await problem.getByRole('button', { name: 'Start queue again' }).click()
  await expect(rows().nth(1)).toContainText('saved and checked')
  await expect(problem).toHaveCount(0)
})

test('keeps the queue after a restart, and waits for the user', async () => {
  await add('works_00001', 'works_00002')
  await app.close()
  await open()
  await openPage(/^Queue \(2\)/)
  await expect(rows()).toContainText(['next', 'waiting'])
  await expect(page.getByRole('contentinfo')).toContainText('The queue is not running')
  await button('Start queue').click()
  await expect(rows()).toContainText(['saved and checked', 'saved and checked'])
  expect(videos()).toHaveLength(2)
})

test('tries a failed video again, but not a private one', async () => {
  await pasteLink(page, linkOf('broken_0001'))
  await page.getByRole('radio', { name: /Audio only/ }).check()
  await button('Add to queue').click()
  await add('refused_001')
  await openPage(/^Queue/)
  await button('Start queue').click()
  await expect(rows().nth(1)).toContainText(FAILURES.private.title)
  await expect(button('Try again: Refused video')).toHaveCount(0)
  await expect(button('Open log: Refused video')).toBeVisible()

  await app.evaluate(({ clipboard }) => {
    clipboard.writeText = (text) => {
      Object.assign(globalThis, { copied: text })
      return Promise.resolve()
    }
  })
  await button('Copy log: Broken video').click()
  await expect(rows().first().getByRole('status')).toHaveText('The log was copied.')
  const copied = await app.evaluate(() => (globalThis as { copied?: string }).copied)
  expect(copied).toContain('something new')

  // YouTube is fine again.
  const fine = { ...known, broken_0001: { title: 'Broken video' } }
  writeFileSync(join(engine, 'videos.json'), JSON.stringify(fine))
  await button('Try again: Broken video').click()
  await expect(rows().first()).toContainText('Audio only, saved and checked')
  await expect(rows().first().getByRole('button', { name: /log/ })).toHaveCount(0)
})

test('saves a video before its details are read, and leaves other videos waiting', async () => {
  await add('works_00001')
  await pasteLink(page, linkOf('later_00001'))
  await expect(page.getByText(/usual quality from Settings: Best quality/)).toBeVisible()
  await button('Save now').click()
  await expect(page.getByRole('heading', { name: 'Queue', exact: true })).toBeVisible()
  await expect(rows().nth(1)).toContainText('getting ready')
  await expect(page.getByText(/The videos you did not start wait/)).toBeVisible()
  await expect(rows().nth(1)).toContainText('Slow video')
  await expect(rows().nth(1)).toContainText('saved and checked')
  await expect(rows().nth(0)).toContainText('next')
  expect(videos()).toHaveLength(1)
  await button('Start queue').click()
  await expect(rows().nth(0)).toContainText('saved and checked')
})

test('says that a video takes its turn after the running download', async () => {
  await pasteLink(page, linkOf('hangs_00001'))
  await page.getByRole('contentinfo').getByRole('button', { name: 'Download' }).click()
  await button('Add another video').click()
  await pasteLink(page, linkOf('later_00001'))
  await button('Save now').click()
  await expect(page.getByRole('status')).toContainText('after the download that is running')
  await expect(linkField(page)).toHaveValue('')
  expect(videos()).toHaveLength(0)

  // Grabmux asks before it closes while something is being downloaded.
  await button('Show download').click()
  await button('Cancel download').click()
  await button('Stop and delete files').click()
  await expect.poll(videos).toHaveLength(1)
})

test('changes waiting videos, one alone and all together', async () => {
  await add('works_00001', 'works_00002')
  await openPage(/^Queue/)
  const dialog = page.getByRole('dialog')
  await button('Change: First video').click()
  await dialog.getByRole('radio', { name: /^Audio only/ }).check()
  await dialog.getByRole('button', { name: 'Save choice' }).click()
  await expect(dialog).toHaveCount(0)
  await expect(rows()).toContainText([/First video\s*Audio only/, /Second video\s*Best quality/])

  await button('Change all waiting videos').click()
  await dialog.getByRole('combobox', { name: 'Quality' }).selectOption('compatible')
  await dialog.getByRole('button', { name: 'Save choice' }).click()
  await expect(rows()).toContainText([/Plays anywhere/, /Plays anywhere/])

  await button('Remove: First video').click()
  await expect(rows()).toHaveCount(1)
  await button('Undo').click()
  await expect(rows()).toContainText(['First video', 'Second video'])
})

test('says why a video that is being saved cannot be changed, and goes on after Undo', async () => {
  await add('hangs_00001')
  await openPage(/^Queue/)
  await button('Start queue').click()
  await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', /[1-9]/)
  await button('Change: Endless video').click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toContainText('being saved now')
  await dialog.getByRole('button', { name: 'Close' }).click()
  await button('Cancel: Endless video').click()
  await button('Stop and keep files').click()
  await expect(rows()).toHaveCount(0)
  await button('Undo').click()
  await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', /[1-9]/)
  // Closing during a download would ask first.
  await button('Cancel: Endless video').click()
  await button('Stop and delete files').click()
  await expect(rows()).toHaveCount(0)
})
