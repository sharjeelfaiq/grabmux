import { execFileSync } from 'node:child_process'
import { existsSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { ffmpeg } from '../engine/local-video'
import { linkOf } from './fake-details'
import { fakeEngine } from './fake-engine'
import { listen } from './heard'
import { launchApp, newProfile } from './launch'
import { pasteLink } from './paste'
import { menuLine, button, download, openPart, panel, savedTiles, saveTo, useMenu } from './screen'

// The real page with real files. Nothing is asked from the internet.

const TITLES = ['First video', 'Second video', 'Third video']
let app: ElectronApplication
let page: Page
let folder: string
let restart: () => Promise<void>
let profile: string

test.beforeEach(async () => {
  profile = newProfile()
  folder = newProfile()
  const videos = TITLES.map((title, index) => [`works_0000${index + 1}`, { title }] as const)
  const engine = fakeEngine(join(profile, 'fake'), Object.fromEntries(videos))
  restart = async () => {
    app = await launchApp(profile, [], engine)
    page = await app.firstWindow()
  }
  await restart()
  await saveTo(app, page, folder)
  for (const [index, [id]] of videos.entries()) {
    await download(page, id)
    await expect(await savedTiles(page)).toHaveCount(index + 1)
  }
})
test.afterEach(() => app.close())

const watch = () => page.getByRole('main', { name: 'Watch' })
const title = () => watch().getByRole('heading')
const player = () => watch().locator('video:not([aria-hidden=true])')
const read = <T>(what: (video: HTMLVideoElement) => T) =>
  player().evaluate(what as (video: SVGElement | HTMLElement) => T)
const isPlaying = () => read((video) => !video.paused && video.readyState > 2)
const opened = async (name: string) => {
  await button(page, `Watch: ${name}`).click()
  await expect(title()).toHaveText(name)
  await expect.poll(isPlaying).toBe(true)
}
const middle = async (share = 0.5) => {
  const box = (await watch().boundingBox())!
  return [box.x + box.width * share, box.y + box.height / 2] as const
}
const options = () => page.getByRole('group', { name: 'Options' })
const fileOf = (name: string) =>
  join(
    folder,
    readdirSync(folder).find((file) => file.startsWith(name))!,
  )

test('plays a saved video, and goes to the others with keys, buttons and the wheel', async () => {
  await opened('Third video')
  expect(await read((video) => [video.videoWidth > 0, video.muted])).toEqual([true, false])
  await expect(button(page, 'Video before this one')).toBeDisabled()
  // Light words on black, whichever design the app has.
  await expect(watch()).toHaveCSS('background-color', 'rgb(0, 0, 0)')
  await expect(title()).toHaveCSS('color', 'rgb(244, 246, 242)')

  await page.keyboard.press('ArrowDown')
  await expect(title()).toHaveText('Second video')
  await expect.poll(isPlaying).toBe(true)
  await button(page, 'Next video').click()
  await expect(title()).toHaveText('First video')
  // Nothing comes after the last one.
  await expect(button(page, 'Next video')).toBeDisabled()
  await page.keyboard.press('PageDown')
  await expect(title()).toHaveText('First video')

  // One turn is one video, however far the wheel goes.
  await page.mouse.move(...(await middle()))
  // All at once, because a slow PC would rest between them, and that is a new turn.
  await Promise.all(Array.from({ length: 6 }, () => page.mouse.wheel(0, -120)))
  await expect(title()).toHaveText('Second video')
  await page.waitForTimeout(400)
  await expect(title()).toHaveText('Second video')

  await page.keyboard.press('Escape')
  await expect(watch()).toHaveCount(0)
  await expect(await savedTiles(page)).toHaveCount(3)
})

test('pauses, plays fast while an edge is held, and moves in the video', async () => {
  await opened('Second video')
  await page.mouse.click(...(await middle()))
  await expect.poll(() => read((video) => video.paused)).toBe(true)
  await page.keyboard.press(' ')
  await expect.poll(isPlaying).toBe(true)

  await page.mouse.move(...(await middle(0.1)))
  await page.mouse.down()
  await expect.poll(() => read((video) => video.playbackRate)).toBe(2)
  await expect(watch().locator('span', { hasText: /^2x$/ })).toBeVisible()
  // Windows says that it has left the window.
  await app.evaluate(({ BrowserWindow }) =>
    BrowserWindow.getAllWindows()[0]!.webContents.sendInputEvent({
      type: 'mouseLeave',
      x: 0,
      y: 0,
    }),
  )
  await page.waitForTimeout(100)
  expect(await read((video) => video.playbackRate)).toBe(2)
  // It slips onto a button.
  const back = (await button(page, 'Back').boundingBox())!
  await page.mouse.move(back.x + 5, back.y + 5)
  await page.waitForTimeout(100)
  expect(await read((video) => video.playbackRate)).toBe(2)
  await page.mouse.up()
  await expect.poll(() => read((video) => video.playbackRate)).toBe(1)
  expect(await read((video) => video.paused)).toBe(false)
  // A press that ends on a button is none.
  await page.mouse.move(...(await middle()))
  await page.mouse.down()
  await page.mouse.move(back.x + 5, back.y + 5)
  await page.mouse.up()
  await expect(title()).toHaveText('Second video')
  expect(await read((video) => video.paused)).toBe(false)

  await button(page, 'Pause').click()
  await page.getByRole('slider', { name: 'Position' }).fill('2')
  await expect.poll(() => read((video) => Math.round(video.currentTime))).toBe(2)
  await button(page, 'Sound off').click()
  expect(await read((video) => video.muted)).toBe(true)
  await page.keyboard.press('m')
  await expect(button(page, 'Sound off')).toBeVisible()
})

test('has the options behind a button and a right click', async () => {
  await opened('Third video')
  await page.mouse.click(...(await middle()), { button: 'right' })
  await options().getByRole('radio', { name: '1.5x' }).click()
  await expect.poll(() => read((video) => video.playbackRate)).toBe(1.5)
  await options().getByRole('radio', { name: 'Next video' }).click()
  await page.keyboard.press('Escape')
  await expect(options()).toBeHidden()
  await expect(title()).toHaveText('Second video', { timeout: 10_000 })

  await button(page, 'Options').click()
  await options().getByRole('radio', { name: 'Stop' }).click()
  await options().getByRole('menuitem', { name: 'Only the video' }).click()
  await expect(button(page, 'Back')).toHaveCount(0)
  await expect(watch().getByRole('status')).toHaveText('A right click brings the buttons back.')
  // It stops at its end, and does not go on.
  await expect.poll(() => read((video) => video.ended), { timeout: 10_000 }).toBe(true)
  await page.keyboard.press('Escape')
  await expect(title()).toHaveText('Second video')
})

test('goes back and on by 10 seconds and fills the window, from Options', async () => {
  await opened('Third video')
  await button(page, 'Pause').click()
  await button(page, 'Options').click()
  // The file is shorter than that, so it stops at both ends and no other one begins.
  await menuLine(page, 'Forward 10 seconds').click()
  expect(await read((video) => video.duration - video.currentTime)).toBeLessThan(0.2)
  await expect(title()).toHaveText('Third video')
  await menuLine(page, 'Back 10 seconds').click()
  expect(await read((video) => video.currentTime)).toBe(0)
  const fill = page.getByRole('switch', { name: 'Fill the screen' })
  await expect(player()).toHaveCSS('object-fit', 'contain')
  await fill.click()
  await expect(player()).toHaveCSS('object-fit', 'cover')
  await page.keyboard.press('Escape')
  await page.keyboard.press('ArrowDown')
  await expect(title()).toHaveText('Second video')
  await expect(player()).toHaveCSS('object-fit', 'cover')
  // It is forgotten with the page.
  await page.keyboard.press('Escape')
  await opened('Second video')
  await expect(player()).toHaveCSS('object-fit', 'contain')
})

test('shows a saved photo between two videos', async () => {
  await app.close()
  const photo = join(folder, 'photo.jpg')
  execFileSync(ffmpeg, ['-f', 'lavfi', '-i', 'color=s=64x36', '-frames:v', '1', photo], {
    stdio: 'ignore',
  })
  const database = new DatabaseSync(join(profile, 'grabmux.db'))
  database
    .prepare('UPDATE downloads SET file_path = ?, title = ? WHERE title = ?')
    .run(photo, 'A photo', 'Second video')
  database.close()
  await restart()
  await openPart(page, 'Saved')
  await opened('Third video')
  await page.keyboard.press('ArrowDown')
  await expect(title()).toHaveText('A photo')
  const shown = watch().getByRole('img', { name: 'A photo' })
  await expect
    .poll(() => shown.evaluate((image) => (image as HTMLImageElement).naturalWidth))
    .toBe(64)
  // It has nothing to play, to pause or to silence.
  for (const name of ['Pause', 'Play', 'Sound off']) await expect(button(page, name)).toHaveCount(0)
  await page.mouse.click(...(await middle()))
  await expect(title()).toHaveText('A photo')
  await button(page, 'Favourite').click()
  await expect(button(page, 'Favourite')).toHaveAttribute('aria-pressed', 'true')
  await button(page, 'Options').click()
  await expect(options().getByRole('menuitem')).toHaveText([
    /Whole screen/,
    'Open in another app',
    'Delete file',
  ])
  await expect(options().getByRole('radio')).toHaveCount(0)
  await page.keyboard.press('Escape')
  await button(page, 'Next video').click()
  await expect(title()).toHaveText('First video')
  await expect.poll(isPlaying).toBe(true)
  await button(page, 'Photo before this one').click()
  await expect(title()).toHaveText('A photo')
  await page.keyboard.press('Escape')
  await button(page, 'Open photo: A photo, favourite').click()
  await expect(shown).toBeVisible()
})

test('leaves out what is gone or broken, and asks before it deletes', async () => {
  rmSync(fileOf('Second video'))
  await opened('Third video')
  await page.keyboard.press('ArrowDown')
  await expect(title()).toHaveText('First video')
  await expect(watch().getByRole('status')).toHaveText(
    'Left out, because it was moved or deleted: Second video',
  )
  await page.keyboard.press('ArrowUp')
  await expect(title()).toHaveText('Third video')

  await button(page, 'Options').click()
  await options().getByRole('menuitem', { name: 'Delete file' }).click()
  await expect(page.getByRole('dialog', { name: 'Delete this file?' })).toBeVisible()
  await expect.poll(() => read((video) => video.paused)).toBe(true)
  const file = fileOf('Third video')
  await button(page, 'Delete the file').click()
  await expect(title()).toHaveText('First video')
  await expect.poll(isPlaying).toBe(true)
  expect(existsSync(file)).toBe(false)
})

test('hands a file that it cannot play to another app, and ends when the user goes elsewhere', async () => {
  await app.evaluate(({ shell }) => {
    shell.openPath = (file) => {
      Object.assign(globalThis, { openedFile: file })
      return Promise.resolve('')
    }
  })
  const openedFile = () =>
    app.evaluate(() => (globalThis as { openedFile?: string }).openedFile ?? null)
  writeFileSync(fileOf('First video'), 'This is no video.')
  await button(page, 'Watch: First video').click()
  await expect.poll(openedFile).toBe(fileOf('First video'))
  await expect(watch()).toHaveCount(0)

  await useMenu(page, 'Second video', 'Open in another app')
  await expect.poll(openedFile).toBe(fileOf('Second video'))

  await opened('Third video')
  await pasteLink(page, linkOf('works_00001'))
  await expect(panel(page)).toBeVisible()
  await expect(page.locator('video')).toHaveCount(0)
})

test('is not disturbed by a sound of Grabmux while it plays', async () => {
  const heard = await listen(page)
  const tell = () =>
    app.evaluate(({ BrowserWindow }) =>
      BrowserWindow.getAllWindows()[0]!.webContents.send('sound:play', 'saved'),
    )
  await opened('Third video')
  await tell()
  // Longer than the sound.
  await page.waitForTimeout(1500)
  expect(await heard()).toEqual([])
  await button(page, 'Pause').click()
  await tell()
  await expect.poll(heard).toEqual(['saved'])
})
