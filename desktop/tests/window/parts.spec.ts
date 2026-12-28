import { readdirSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { fakeStart, linkOf, startedDownloads } from './fake-details'
import { fakeEngine } from './fake-engine'
import { launchApp, newProfile } from './launch'
import { pasteLink } from './paste'
import {
  button,
  downloadButton,
  leaveOptions,
  option,
  panel,
  queueButton,
  queueRows,
  savedTiles,
  saveTo,
  useMenu,
} from './screen'

// The real window, backend and FFmpeg. The video is three seconds long, and it is downloaded whole
// and then cut. What the files begin with is tested in tests/engine/parts.test.ts.
let programs: string
let folder: string
let app: ElectronApplication
let page: Page
test.beforeAll(() => {
  programs = fakeEngine(join(newProfile(), 'engine'), {
    parts_00001: {
      title: 'Kites',
      chapters: [
        { title: 'Take-off', start_time: 0, end_time: 1 },
        { title: 'Landing', start_time: 1, end_time: 3 },
      ],
    },
    plain_00001: { title: 'Plain' },
  })
})
test.beforeEach(async () => {
  folder = newProfile()
  app = await launchApp(newProfile(), [], programs)
  page = await app.firstWindow()
  await saveTo(app, page, folder)
})
test.afterEach(() => app.close())

const wish = () => option(page, 'Only a part')
const time = (name: string) => panel(page).getByRole('textbox', { name, exact: true })
const chapter = (name: string) =>
  panel(page).getByRole('checkbox', { name: new RegExp(`^${name}`) })
const use = () => button(page, 'Done')

test('saves the typed part, and names it in the file and the history', async () => {
  await pasteLink(page, linkOf('plain_00001'))
  await expect(await wish()).toContainText('Whole video')
  await (await wish()).click()
  await expect(panel(page).getByRole('list', { name: 'Chapters' })).toHaveCount(0)
  await time('Start').fill('0:01')
  await time('End').fill('0:02')
  await expect(panel(page)).toContainText('0:01 of 0:03')
  await use().click()
  await expect(await wish()).toContainText('0:01 to 0:02')
  await leaveOptions(page)
  await downloadButton(page).click()
  await expect(await savedTiles(page)).toHaveCount(1)
  await expect(await savedTiles(page)).toContainText('0:01 to 0:02')
  expect(readdirSync(folder)).toEqual(['Plain (0m01s to 0m02s) [plain_00001].mp4'])
  // It is no reason to leave the whole video out.
  await pasteLink(page, linkOf('plain_00001'))
  await expect(panel(page)).toContainText('You saved a part of this video')
  await expect(await wish()).toContainText('Whole video')
})

test('does not go on with wrong times', async () => {
  await pasteLink(page, linkOf('plain_00001'))
  await (await wish()).click()
  await time('Start').fill('0:02')
  await time('End').fill('0:01')
  await expect(panel(page).getByRole('alert')).toHaveText('The end has to come after the start.')
  await expect(use()).toBeDisabled()
  await time('End').fill('0:09')
  await expect(panel(page).getByRole('alert')).toHaveText('This video ends at 0:03.')
  await button(page, 'Back').click()
  await expect(await wish()).toContainText('This video ends at 0:03.')
  await leaveOptions(page)
  await expect(downloadButton(page)).toBeDisabled()
})

test('saves several chapters in one go, each as a file', async () => {
  await pasteLink(page, linkOf('parts_00001'))
  await (await wish()).click()
  await chapter('Take-off').check()
  await chapter('Landing').check()
  await expect(panel(page)).toContainText('2 parts, 0:03 of 0:03')
  await use().click()
  await expect(await wish()).toContainText('2 parts')
  await leaveOptions(page)
  await expect(downloadButton(page)).toContainText('Download 2 parts')
  await downloadButton(page).click()
  await expect(await savedTiles(page)).toHaveCount(2, { timeout: 20_000 })
  expect(readdirSync(folder).sort()).toEqual([
    'Kites (Landing, 0m01s to end) [parts_00001].mp4',
    'Kites (Take-off, 0m00s to 0m01s) [parts_00001].mp4',
  ])
})

test('drags the ends with the keyboard, and asks for an exact cut', async () => {
  await fakeStart(app, { ok: false, problem: 'busy', message: 'Stopped by the test.' })
  await pasteLink(page, linkOf('parts_00001'))
  await (await wish()).click()
  await panel(page).getByRole('slider', { name: 'Drag the start' }).press('ArrowRight')
  await panel(page).getByRole('slider', { name: 'Drag the end' }).press('ArrowLeft')
  await expect(time('Start')).toHaveValue('0:01')
  await expect(time('End')).toHaveValue('0:02')
  await panel(page).getByRole('switch', { name: 'Cut to the exact second' }).click()
  await leaveOptions(page)
  await downloadButton(page).click()
  await expect
    .poll(async () => ((await startedDownloads(app)) as { quality: object }[])[0]?.quality)
    .toEqual({ kind: 'best', container: 'mp4', part: { start: 1, end: 2, isExact: true } })
})

test('keeps and changes the part of a video in the queue', async () => {
  await pasteLink(page, linkOf('parts_00001'))
  await (await wish()).click()
  await chapter('Landing').check()
  await leaveOptions(page)
  await queueButton(page).click()
  await expect(queueRows(page)).toContainText('0:01 to the end')
  await useMenu(page, 'Kites', 'Change quality')
  await expect(await wish()).toContainText('Landing')
  await (await wish()).click()
  // One download stays one file.
  await expect(button(page, 'Add another part')).toHaveCount(0)
  await chapter('Take-off').check()
  await expect(chapter('Landing')).not.toBeChecked()
  await leaveOptions(page)
  await button(page, 'Save choice').click()
  await expect(queueRows(page)).toContainText('0:00 to 0:01')
})
