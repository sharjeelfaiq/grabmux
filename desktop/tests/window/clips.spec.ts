import { readdirSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { linkOf } from './fake-details'
import { fakeEngine } from './fake-engine'
import { launchApp, newProfile } from './launch'
import { pasteLines, pasteLink } from './paste'
import { button, downloadButton, leaveOptions, option, panel, savedTiles, saveTo } from './screen'

// The real window, backend and FFmpeg. How yt-dlp reads a clip is tested in
// tests/engine/keep-player.test.ts.
const CLIP = 'https://www.youtube.com/clip/UgkxMadeUpClip01'
let programs: string
let folder: string
let app: ElectronApplication
let page: Page
test.beforeAll(() => {
  programs = fakeEngine(join(newProfile(), 'engine'), {
    UgkxMadeUpClip01: { title: 'Kites', clip: { id: 'whole_00001', start: 1, end: 2 } },
    whole_00001: { title: 'Kites' },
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
const CUT = 'Kites (0m01s to 0m02s) [whole_00001].mp4'

test('saves a clip as this part of its video, or all of it', async () => {
  await pasteLink(page, CLIP)
  await expect(panel(page)).toContainText('This link is a clip, 0:01 to 0:02.')
  await expect(await wish()).toContainText('0:01 to 0:02')
  await leaveOptions(page)
  await button(page, 'Save the whole video').click()
  await expect(await wish()).toContainText('Whole video')
  await leaveOptions(page)
  await button(page, 'Save only the clip').click()
  await downloadButton(page).click()
  await expect(await savedTiles(page)).toHaveCount(1)
  await expect(await savedTiles(page)).toContainText('0:01 to 0:02')
  expect(readdirSync(folder)).toEqual([CUT])
})

test('saves a clip from a list of links as a clip', async () => {
  await pasteLines(page, CLIP, linkOf('whole_00001'))
  await panel(page).getByRole('button', { name: /^Add/ }).click()
  await button(page, 'Start all').click()
  await expect(await savedTiles(page)).toHaveCount(2, { timeout: 20_000 })
  expect(readdirSync(folder).sort()).toEqual([CUT, 'Kites [whole_00001].mp4'])
})

test('offers to begin where the link starts', async () => {
  await pasteLink(page, `${linkOf('whole_00001')}&t=1s`)
  await expect(panel(page)).toContainText('This link starts at 0:01.')
  // Nothing is left out unless the user wants that.
  await expect(await wish()).toContainText('Whole video')
  await leaveOptions(page)
  await button(page, 'Save from 0:01').click()
  await expect(await wish()).toContainText('0:01 to the end')
  await leaveOptions(page)
  await button(page, 'Save the whole video').click()
  await expect(await wish()).toContainText('Whole video')
  await leaveOptions(page)
  await button(page, 'Close').click()
  await pasteLink(page, `${linkOf('whole_00001')}&t=5000`)
  await expect(panel(page)).not.toContainText('This link starts')
})
