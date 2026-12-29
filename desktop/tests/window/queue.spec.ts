import { readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { FAILURES } from '../../../shared/src/facts/problems/failures'
import errors from '../samples/errors.json' with { type: 'json' }
import { linkOf } from './fake-details'
import { fakeEngine, sampleText, type Behaviour } from './fake-engine'
import { launchApp, newProfile } from './launch'
import { linkField, pasteLink } from './paste'
import {
  menuLine,
  addToQueue,
  button,
  changeAll,
  download,
  downloadButton,
  lastDownload,
  now,
  openPart,
  panel,
  partButton,
  queueButton,
  queueRows,
  savedTiles,
  saveTo,
  stop,
  useMenu,
  videoTitle,
  problemOf,
} from './screen'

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
test.beforeAll(() => void (engine = join(newProfile(), 'engine')))
test.beforeEach(async () => {
  // A test may have changed what its videos do.
  programs = fakeEngine(engine, known)
  profile = newProfile()
  folder = newProfile()
  await open()
  await saveTo(app, page, folder)
})
test.afterEach(() => app.close())

async function open() {
  app = await launchApp(profile, [], programs)
  page = await app.firstWindow()
}
const press = (name: string) => button(page, name).click()
const choose = (name: string) => menuLine(page, name).click()
const rows = () => queueRows(page)
const videos = () => readdirSync(folder).filter((name) => name.endsWith('.mp4'))

async function addSound(id: string) {
  await pasteLink(page, linkOf(id))
  await panel(page).getByRole('radio', { name: 'Audio only' }).check()
  await queueButton(page).click()
}

test('shows, moves and removes waiting videos, and saves the rest in order', async () => {
  await addSound('works_00001')
  await expect(page.getByText('Added to the queue: First video')).toBeVisible()
  await expect(linkField(page)).toHaveValue('')
  await addToQueue(page, 'refused_001', 'works_00002', 'works_00003')
  await expect(rows()).toHaveCount(4)
  await expect(rows().first()).toContainText('Audio only, next')
  await expect(menuLine(page, 'Move up: First video')).toHaveCount(0)
  await press('More: First video')
  await expect(menuLine(page, 'Move up: First video')).toBeDisabled()
  await page.keyboard.press('Escape')
  await press('More: Third video')
  await expect(menuLine(page, 'Move down: Third video')).toBeDisabled()

  await choose('Move up: Third video')
  await expect(rows()).toContainText([
    'First video',
    'Refused video',
    'Third video',
    'Second video',
  ])
  // The menu stays open, with the keyboard on the same button of the same video.
  await expect(menuLine(page, 'Move up: Third video')).toBeFocused()
  await page.keyboard.press('Escape')
  await useMenu(page, 'Second video', 'Remove')
  await expect(rows()).toHaveCount(3)

  await press('Start all')
  // The saved ones are among the saved videos now. What failed stays with its reason.
  await expect(await savedTiles(page)).toContainText(['Third video', 'First video'])
  await openPart(page, 'Downloading')
  const refused = rows().filter({ hasText: 'Refused video' })
  await expect(refused).toContainText(FAILURES.private.title)
  expect(videos()).toHaveLength(1)
  await useMenu(page, 'Refused video', 'Remove')
  await expect(refused).toHaveCount(0)
  await expect(await savedTiles(page)).toHaveCount(2)
})

test('adds a video while another one is being downloaded', async () => {
  await download(page, 'hangs_00001')
  await expect(now(page)).toContainText('Endless video')
  await expect(linkField(page)).toHaveValue('')
  await pasteLink(page, linkOf('works_00001'))
  await expect(queueButton(page)).toBeEnabled()
  await expect(downloadButton(page)).toHaveCount(0)
  await queueButton(page).click()
  await expect(rows()).toContainText(['First video'])
  await expect(rows()).toContainText(['next'])

  // The first download is stopped, so it is the turn of the queue.
  await stop(page, 'Endless video')
  await expect(await savedTiles(page)).toContainText(['First video'])
  await openPart(page, 'Downloading')
  await expect(lastDownload(page)).toContainText('stopped')
  await press('Show the video again')
  await expect(videoTitle(page)).toHaveText('Endless video')
})

test('cancels the current video without stopping the queue', async () => {
  await addToQueue(page, 'hangs_00001', 'works_00001')
  await press('Start all')
  await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', /[1-9]/)
  await expect(button(page, 'Start all')).toHaveCount(0)
  await stop(page, 'Endless video')
  await expect(rows()).toHaveCount(0)
  await expect(await savedTiles(page)).toHaveCount(1)
  await expect(await savedTiles(page)).toContainText('First video')
  expect(readdirSync(folder)).toHaveLength(1)
})

test('explains why the queue stopped at the bot check', async () => {
  await addToQueue(page, 'works_00001', 'blocked_001', 'works_00002')
  await press('Start all')
  const problem = problemOf(page)
  await expect(problem).toContainText(FAILURES['bot-check'].title)
  await expect(problem).toContainText('The queue stopped')
  await problem.getByRole('button', { name: 'Log and report' }).click()
  await expect(problem.getByRole('button', { name: 'Open log' })).toBeVisible()
  await expect(await savedTiles(page)).toContainText(['First video'])
  await openPart(page, 'Downloading')
  await expect(rows()).toContainText([/Blocked video.*next/s, /Second video/])
  // One way to go on, beside the explanation.
  await expect(button(page, 'Start all')).toHaveCount(0)
  expect(videos()).toHaveLength(1)

  await useMenu(page, 'Blocked video', 'Remove')
  await problem.getByRole('button', { name: 'Try again' }).click()
  await expect(problem).toHaveCount(0)
  await expect(await savedTiles(page)).toContainText(['Second video', 'First video'])
})

test('keeps the queue after a restart, and waits for the user', async () => {
  await addToQueue(page, 'works_00001', 'works_00002')
  await app.close()
  await open()
  await expect(partButton(page, 'Downloading')).toHaveAccessibleName('Downloading, 2 in the list')
  await openPart(page, 'Downloading')
  await expect(rows()).toContainText(['next', 'Second video'])
  await expect(now(page)).toHaveCount(0)
  await press('Start all')
  await expect(await savedTiles(page)).toHaveCount(2)
  expect(videos()).toHaveLength(2)
})

test('tries a failed video again, but not a private one', async () => {
  await addSound('broken_0001')
  await addToQueue(page, 'refused_001')
  await press('Start all')
  await expect(rows().nth(1)).toContainText(FAILURES.private.title)
  await expect(button(page, 'Try again: Refused video')).toHaveCount(0)

  await app.evaluate(({ clipboard }) => {
    clipboard.writeText = (text) => {
      Object.assign(globalThis, { copied: text })
      return Promise.resolve()
    }
  })
  await press('More: Broken video')
  await expect(menuLine(page, 'Open log: Broken video')).toBeVisible()
  await choose('Copy log: Broken video')
  await expect(rows().first().getByRole('status')).toHaveText('The log was copied.')
  const copied = await app.evaluate(() => (globalThis as { copied?: string }).copied)
  expect(copied).toContain('something new')
  await page.keyboard.press('Escape')

  // YouTube is fine again.
  const fine = { ...known, broken_0001: { title: 'Broken video' } }
  writeFileSync(join(engine, 'videos.json'), JSON.stringify(fine))
  await press('Try again: Broken video')
  await openPart(page, 'Saved')
  await expect(button(page, 'Play: Broken video')).toBeVisible()
  await expect((await savedTiles(page)).first()).toContainText('Audio only')
  await openPart(page, 'Downloading')
  await expect(rows().first()).toContainText('saved and checked')
})

test('saves a video before its details are read, and leaves other videos waiting', async () => {
  await addToQueue(page, 'works_00001')
  await pasteLink(page, linkOf('later_00001'))
  await expect(page.getByText(/usual quality from Settings: Best quality/)).toBeVisible()
  await press('Save now')
  await expect(panel(page)).toHaveCount(0)
  await expect(now(page)).toContainText('Getting ready')
  await expect(button(page, 'Start all')).toBeVisible()
  // Reading this one takes three seconds by itself.
  await expect(await savedTiles(page)).toContainText(['Slow video'], { timeout: 20_000 })
  await openPart(page, 'Downloading')
  await expect(rows()).toHaveCount(1)
  await expect(rows()).toContainText('next')
  expect(videos()).toHaveLength(1)
  await press('Start all')
  await expect(await savedTiles(page)).toContainText(['First video', 'Slow video'])
})

test('says that a video takes its turn after the running download', async () => {
  await download(page, 'hangs_00001')
  await pasteLink(page, linkOf('later_00001'))
  await press('Save now')
  await expect(page.getByText(/after the download that is running/)).toBeVisible()
  await expect(linkField(page)).toHaveValue('')
  expect(videos()).toHaveLength(0)

  // Grabmux asks before it closes while something is being downloaded.
  await stop(page, 'Endless video')
  // Reading this one takes three seconds by itself.
  await expect.poll(videos, { timeout: 20_000 }).toHaveLength(1)
})

test('changes waiting videos, one alone and all together', async () => {
  await addToQueue(page, 'works_00001', 'works_00002')
  await useMenu(page, 'First video', 'Change quality')
  await panel(page).getByRole('radio', { name: 'Audio only' }).check()
  await press('Save choice')
  await expect(panel(page)).toHaveCount(0)
  await expect(rows()).toContainText([/First video\s*Audio only/, /Second video\s*Best quality/])

  await changeAll(page)
  await panel(page).getByRole('combobox', { name: 'Quality' }).selectOption('compatible')
  await press('Save choice')
  await expect(rows()).toContainText([/Plays anywhere/, /Plays anywhere/])

  await useMenu(page, 'First video', 'Remove')
  await expect(rows()).toHaveCount(1)
  await press('Undo')
  await expect(rows()).toContainText(['First video', 'Second video'])
})

test('changes a video that could not be saved', async () => {
  await addToQueue(page, 'broken_0001')
  await press('Start all')
  await expect(rows()).toContainText(FAILURES.unknown.title)
  await useMenu(page, 'Broken video', 'Change quality')
  // Its details were not kept, so the general choices are offered.
  await panel(page)
    .getByRole('combobox', { name: 'Quality' })
    .selectOption({ label: 'Plays anywhere' })
  await press('Save choice')
  await expect(rows()).toContainText('Plays anywhere')
})

test('has no way to change a video that is being saved, and goes on after Undo', async () => {
  await addToQueue(page, 'hangs_00001')
  await press('Start all')
  await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', /[1-9]/)
  await expect(button(page, 'More: Endless video')).toHaveCount(0)
  await stop(page, 'Endless video', 'Stop and keep files')
  await expect(now(page)).toHaveCount(0)
  await press('Undo')
  await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', /[1-9]/)
  // Closing during a download would ask first.
  await stop(page, 'Endless video')
  await expect(now(page)).toHaveCount(0)
})
