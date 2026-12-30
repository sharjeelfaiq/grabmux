import { execFileSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { ffmpeg } from '../engine/local-video'
import { fakeEngine } from './fake-engine'
import { launchApp, newProfile } from './launch'
import { button, openPart, useMenu } from './screen'

// The real page, backend and FFmpeg, with real files. Nothing is asked from the internet.

const FILES = [
  { title: 'Long talk', seconds: 1500 },
  { title: 'Two languages', seconds: 30 },
  { title: 'Without words', seconds: 30 },
]
let folder: string
let profile: string
/** The real FFmpeg, and a yt-dlp that is never asked. */
let programs: string
let app: ElectronApplication
let page: Page

const fileOf = (title: string) => join(folder, `${title}.mp4`)
const time = (seconds: number) =>
  `${new Date(seconds * 1000).toISOString().slice(11, 23).replace('.', ',')}`
const srt = (...lines: [from: number, to: number, text: string][]) =>
  lines
    .map(([from, to, text], at) => `${at + 1}\n${time(from)} --> ${time(to)}\n${text}\n`)
    .join('\n')

test.beforeAll(() => {
  folder = newProfile()
  programs = fakeEngine(join(newProfile(), 'engine'), {})
  const inside = join(folder, 'inside.txt')
  writeFileSync(inside, srt([0, 30, 'یہاں سے پورا ساحل نظر آتا ہے۔']))
  for (const { title, seconds } of FILES) {
    const hasTwo = title === 'Two languages'
    execFileSync(ffmpeg, [
      ...['-v', 'error', '-f', 'lavfi', '-i', 'color=c=white:s=64x36:r=5'],
      ...(hasTwo ? ['-f', 'srt', '-i', inside, '-map', '0:v', '-map', '1:s'] : []),
      ...(hasTwo ? ['-c:s', 'mov_text', '-metadata:s:s:0', 'handler_name=Urdu'] : []),
      ...['-t', `${seconds}`, '-c:v', 'libopenh264', '-movflags', '+faststart', fileOf(title)],
    ])
  }
  const words =
    'From here you can see the whole coast, and it never gets boring, whatever the weather'
  writeFileSync(
    fileOf('Two languages').replace('.mp4', '.en.srt'),
    srt([0, 10, 'Hello'], [10, 20, 'Goodbye\nfor now'], [20, 30, words]),
  )
  writeFileSync(fileOf('Long talk').replace('.mp4', '.en-auto.srt'), srt([0, 1500, 'a long talk']))
})
test.beforeEach(async () => {
  profile = newProfile()
  // The first start makes the database.
  app = await launchApp(profile)
  page = await app.firstWindow()
  await expect(page.getByRole('main')).toBeVisible()
  await app.close()
  const database = new DatabaseSync(join(profile, 'grabmux.db'))
  const add = database.prepare(
    `INSERT INTO downloads (video_id, title, quality, file_path, finished_at, duration_seconds)
     VALUES (?, ?, '{"kind":"best"}', ?, ?, ?)`,
  )
  FILES.forEach(({ title, seconds }, index) => {
    const at = new Date(Date.now() - index * 1000).toISOString()
    add.run(`works_0000${index}`, title, fileOf(title), at, seconds)
  })
  database.close()
  await start()
})
test.afterEach(() => app.close())

async function start() {
  app = await launchApp(profile, [], programs)
  page = await app.firstWindow()
  await openPart(page, 'Saved')
}
const watch = () => page.getByRole('main', { name: 'Watch' })
const open = async (title: string) => {
  await page.getByRole('button', { name: new RegExp(`^Watch: ${title}`) }).click()
  await expect(watch().getByRole('heading')).toHaveText(title)
  // Until the player knows the length, there is nowhere to go.
  await expect.poll(async () => Number(await position().getAttribute('max'))).toBeGreaterThan(1)
}
const player = () => watch().locator('video:not([aria-hidden=true])')
const at = () => player().evaluate((video) => (video as HTMLVideoElement).currentTime)
const position = () => page.getByRole('slider', { name: 'Position' })
const goTo = (seconds: number) => position().fill(String(seconds))
const said = () => watch().locator('[data-subtitle]')
const options = () => page.getByRole('group', { name: 'Options' })
const choose = async (group: string, name: string) => {
  await button(page, 'Options').click()
  await options()
    .getByRole('radiogroup', { name: group, exact: true })
    .getByRole('radio', { name, exact: true })
    .click()
  await page.keyboard.press('Escape')
}

test('shows subtitles in the file and beside it, and keeps the choice for the next video', async () => {
  await open('Two languages')
  await expect(said()).toHaveCount(0)
  await choose('Subtitles', 'English')
  await expect(said()).toHaveText('Hello')
  await button(page, 'Pause').click()
  await goTo(15)
  await expect(said()).toHaveText('Goodbyefor now')
  await expect(said().locator('span')).toHaveCount(2)

  await choose('Subtitles', 'Urdu')
  await expect(said()).toHaveText('یہاں سے پورا ساحل نظر آتا ہے۔')
  await expect(said().locator('span')).toHaveCSS('direction', 'rtl')
  await choose('Subtitles', 'English')

  // The next one has only automatic ones in this language, and the last one has none.
  await button(page, 'Back').click()
  await open('Long talk')
  await expect(said()).toHaveText('a long talk')
  await button(page, 'Back').click()
  await open('Without words')
  await expect(said()).toHaveCount(0)
  await button(page, 'Options').click()
  await expect(options().getByRole('radiogroup', { name: 'Speed' })).toBeVisible()
  await expect(options().getByRole('radiogroup', { name: 'Subtitles' })).toHaveCount(0)
  await page.keyboard.press('Escape')
  await page.keyboard.press('c')

  // Also after a new start. The key C turns them off and on.
  await app.close()
  await start()
  await open('Two languages')
  await expect(said()).toHaveText('Hello')
  await page.keyboard.press('c')
  await expect(said()).toHaveCount(0)
  await page.keyboard.press('c')
  await expect(said()).toHaveText('Hello')
})

test('stays in time at double speed, and lies free of all buttons in every window', async () => {
  await open('Two languages')
  await choose('Subtitles', 'English')
  await choose('Speed', '2x')
  await goTo(9)
  await expect(said()).toHaveText('Goodbyefor now')
  expect(await at()).toBeGreaterThanOrEqual(10)
  await button(page, 'Pause').click()
  await choose('Size of the subtitles', 'Large')

  for (const [width, height] of [
    [1180, 800],
    [800, 560],
    [480, 500],
  ] as const) {
    await app.evaluate(
      ({ BrowserWindow }, [width, height]) => {
        BrowserWindow.getAllWindows()[0]!.setContentSize(width!, height!)
      },
      [width, height],
    )
    for (const second of [20.5, 23, 27, 29.5]) {
      await goTo(second)
      await expect(said()).toContainText(/\w/)
      const mine = (await said().boundingBox())!
      const line = parseFloat(await said().evaluate((one) => getComputedStyle(one).lineHeight))
      expect(mine.height).toBeLessThan(line * 2.6)
      for (const other of await watch().getByRole('button').or(position()).all()) {
        const box = (await other.boundingBox())!
        const isApart =
          box.x >= mine.x + mine.width ||
          box.x + box.width <= mine.x ||
          box.y >= mine.y + mine.height ||
          box.y + box.height <= mine.y
        const name = await other.getAttribute('aria-label')
        expect(isApart, `${name} in ${width} x ${height}`).toBe(true)
      }
    }
  }
  // Without the buttons they lie lower.
  const before = (await said().boundingBox())!.y
  await button(page, 'Options').click()
  await options().getByRole('menuitem', { name: 'Only the video' }).click()
  await expect.poll(async () => (await said().boundingBox())!.y).toBeGreaterThan(before)
})

test('goes on where a long video was stopped, and Listen only does too', async () => {
  await open('Long talk')
  await expect.poll(at).toBeLessThan(10)
  await goTo(700)
  await expect.poll(at).toBeGreaterThan(699)
  await button(page, 'Back').click()
  const tile = page.getByRole('button', { name: /^Watch: Long talk/ })
  await expect(tile).toHaveAccessibleName('Watch: Long talk, stopped at 11:40')
  const line = tile.locator('[data-watched]')
  const share = (await line.boundingBox())!.width / (await tile.boundingBox())!.width
  expect(share).toBeCloseTo(700 / 1500, 1)

  await app.close()
  await start()
  await open('Long talk')
  await expect(watch().getByRole('status')).toContainText('From 11:40')
  await expect.poll(at).toBeGreaterThan(699)
  await button(page, 'Options').click()
  await options().getByRole('menuitem', { name: 'Listen only' }).click()
  await page.getByRole('button', { name: /^Show player/ }).click()
  await expect.poll(async () => Number(await position().inputValue())).toBeGreaterThan(699)
  await button(page, 'Close').click()
  await page.getByRole('button', { name: 'Stop listening' }).click()

  await openPart(page, 'Saved')
  await open('Long talk')
  await button(page, 'From the beginning').click()
  await expect.poll(at).toBeLessThan(20)
  await expect(watch().getByText('From the beginning')).toHaveCount(0)
  await button(page, 'Back').click()
  await expect(button(page, 'Watch: Long talk')).toBeVisible()
})

test('forgets the place of one video, and begins a short one at its beginning', async () => {
  await open('Long talk')
  await goTo(700)
  await expect.poll(at).toBeGreaterThan(699)
  await button(page, 'Back').click()
  await useMenu(page, 'Long talk', 'Forget the place')
  await expect(button(page, 'Watch: Long talk')).toBeVisible()
  await open('Long talk')
  await expect.poll(at).toBeLessThan(20)
  await button(page, 'Back').click()

  await open('Without words')
  await goTo(20)
  await button(page, 'Back').click()
  await open('Without words')
  expect(await at()).toBeLessThan(10)
})
