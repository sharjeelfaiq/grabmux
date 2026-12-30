import { readdirSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { linkOf } from './fake-details'
import { fakeEngine } from './fake-engine'
import { launchApp, newProfile } from './launch'
import { pasteLink } from './paste'
import {
  button,
  downloadButton,
  lastDownload,
  leaveOptions,
  openOption,
  option,
  panel,
  savedTiles,
  saveTo,
} from './screen'

// The real window and backend. More about the files is in tests/engine/extra-files.test.ts.
let programs: string
let folder: string
let app: ElectronApplication
let page: Page
test.beforeAll(() => {
  programs = fakeEngine(join(newProfile(), 'engine'), { works_00001: { title: 'Kites' } })
})
test.beforeEach(async () => {
  folder = newProfile()
  app = await launchApp(newProfile(), [], programs)
  page = await app.firstWindow()
  await saveTo(app, page, folder)
  await pasteLink(page, linkOf('works_00001'))
})
test.afterEach(() => app.close())

const NAME = 'Kites [works_00001]'
const extras = () => option(page, 'Extra files')
const tick = (name: string) => panel(page).getByRole('checkbox', { name })

/** Answers for YouTube, which no test may reach. */
const answerWithPicture = () =>
  app.evaluate(({ nativeImage, session }) => {
    const jpeg = nativeImage
      .createFromBitmap(Buffer.alloc(64 * 36 * 4, 120), { width: 64, height: 36 })
      .toJPEG(90)
    session.defaultSession.protocol.handle(
      'https',
      () => new Response(new Uint8Array(jpeg), { headers: { 'content-type': 'image/jpeg' } }),
    )
  })

async function choose(...names: string[]) {
  await openOption(page, 'Extra files')
  for (const name of names) await tick(name).check()
  await leaveOptions(page)
}

test('saves the preview picture beside the video, and both can be opened', async () => {
  await answerWithPicture()
  await choose('Preview picture')
  await expect(await extras()).toContainText('preview picture')
  await leaveOptions(page)
  await downloadButton(page).click()
  await expect(lastDownload(page)).toContainText('with preview picture, 2 files')
  expect(readdirSync(folder)).toEqual([`${NAME}.jpg`, `${NAME}.mp4`])
  const tile = await savedTiles(page)
  await tile.getByRole('button', { name: 'Show files: Kites' }).click()
  await expect(tile.getByRole('button', { name: 'Open file: Preview picture' })).toBeVisible()
})

test('saves the picture without the video, until the user wants the video after all', async () => {
  await answerWithPicture()
  await choose('Preview picture', 'Only these files, without the video')
  await expect(panel(page)).toContainText('Grabmux saves only the preview picture')
  await expect(panel(page).getByRole('radio')).toHaveCount(0)
  await button(page, 'Save the video too').click()
  await expect(panel(page).getByRole('radio', { name: /^Audio only/ })).toBeVisible()
  await choose('Only these files, without the video')
  await expect(downloadButton(page)).toHaveText('Download 1 file')
  await downloadButton(page).click()
  await expect(lastDownload(page)).toContainText('Only preview picture')
  expect(readdirSync(folder)).toEqual([`${NAME}.jpg`])
  await expect(await savedTiles(page)).toHaveCount(1)
})

test('saves the video when the site does not give out its picture', async () => {
  await choose('Preview picture')
  await downloadButton(page).click()
  await expect(lastDownload(page)).toContainText('Not every file that you wanted')
  expect(readdirSync(folder)).toEqual([`${NAME}.mp4`])
})

test('saves the description, a link and the details without the video', async () => {
  const names = ['Description', 'Link to the page', 'Details file']
  await choose(...names, 'Only these files, without the video')
  await expect(panel(page)).toContainText(
    'only the description, the link to the page and the details file, without the video.',
  )
  await downloadButton(page).click()
  await expect(lastDownload(page)).toContainText('Only description, link to the page, details file')
  const endings = ['.json', '.txt', '.url']
  expect(readdirSync(folder).sort()).toEqual(endings.map((ending) => `${NAME}${ending}`))
  const tile = await savedTiles(page)
  await tile.getByRole('button', { name: 'Show files: Kites' }).click()
  for (const name of names)
    await expect(tile.getByRole('button', { name: `Open file: ${name}` })).toBeVisible()
})
