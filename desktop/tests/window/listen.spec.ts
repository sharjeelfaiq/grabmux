import { execFileSync } from 'node:child_process'
import { renameSync } from 'node:fs'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { listen } from './heard'
import { launchApp, newProfile, projectRoot } from './launch'
import { menuLine, button, openPart, openSettings, panel, savedTiles, useMenu } from './screen'

// The real page with real files, which are silent. Nothing is asked from the internet.

const ffmpeg = join(projectRoot, 'vendor/ffmpeg/ffmpeg.exe')
/** The newest one is the first in the list. */
const FILES = [
  { title: 'Long talk', ending: 'mp3', seconds: 1500 },
  { title: 'Short song', ending: 'm4a', seconds: 20 },
  { title: 'Birds', ending: 'opus', seconds: 20 },
  { title: 'Rain', ending: 'flac', seconds: 20 },
  { title: 'Wind', ending: 'aac', seconds: 20 },
  { title: 'Waves', ending: 'wav', seconds: 20 },
  { title: 'Kites', ending: 'mp4', seconds: 20 },
]
let folder: string
let profile: string
let app: ElectronApplication
let page: Page

const fileOf = (title: string) =>
  join(folder, `${title}.${FILES.find((one) => one.title === title)!.ending}`)

test.beforeAll(() => {
  folder = newProfile()
  for (const { title, seconds, ending } of FILES) {
    const picture = ending === 'mp4' ? ['-f', 'lavfi', '-i', 'color=s=64x36:r=5'] : []
    const sound = ['-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=mono']
    execFileSync(
      ffmpeg,
      [
        ...picture,
        ...sound,
        '-t',
        `${seconds}`,
        '-c:v',
        'libopenh264',
        '-b:a',
        '32k',
        fileOf(title),
      ],
      {
        stdio: 'ignore',
      },
    )
  }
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
     VALUES (?, ?, ?, ?, ?, ?)`,
  )
  FILES.forEach(({ title, ending, seconds }, index) => {
    const quality = JSON.stringify(ending === 'mp4' ? { kind: 'best' } : { kind: 'audio' })
    const day = new Date(Date.UTC(2026, 0, 20 - index)).toISOString()
    add.run(`sound_0000${index}`, title, quality, fileOf(title), day, seconds)
  })
  database.close()
  await start()
})
test.afterEach(() => app.close())

async function start() {
  app = await launchApp(profile)
  page = await app.firstWindow()
  // Nothing opens on the screen of the person who runs the tests.
  await app.evaluate(({ shell }) => void (shell.openPath = () => Promise.resolve('')))
  await openPart(page, 'Saved')
}
const line = () => page.getByRole('region', { name: 'Listening' })
const large = () => panel(page)
const now = () => page.evaluate(() => navigator.mediaSession.metadata?.title)
const state = () => page.evaluate(() => navigator.mediaSession.playbackState)
const position = () => large().getByRole('slider', { name: 'Position' })
const at = async () => Number(await position().inputValue())
const goTo = (seconds: number) => position().fill(String(seconds))
const play = async (title: string) => {
  await button(page, `Play: ${title}`).click()
  await expect(line()).toContainText(title)
  await expect.poll(now).toBe(title)
  await expect.poll(state).toBe('playing')
}
const showLarge = () =>
  line()
    .getByRole('button', { name: /^Show player/ })
    .click()

test('plays every kind of sound that Grabmux saves, and goes on by itself', async () => {
  await play('Long talk')
  await expect(button(page, 'Watch: Kites')).toBeVisible()
  await showLarge()
  await expect(large()).toContainText('Order, 1 of 6')
  await expect(large().getByRole('button', { name: 'The one before' })).toBeDisabled()
  const titles = FILES.slice(1, 6).map(({ title }) => title)
  for (const title of titles) {
    await button(page, 'The next one').click()
    await expect.poll(now).toBe(title)
    await expect(position()).toHaveAttribute('aria-valuetext', /of 0:20$/)
    await expect.poll(at).toBeGreaterThan(0.2)
    await goTo(15)
    await expect.poll(at).toBeGreaterThan(15.2)
  }
  // Nothing comes after the last one, and it can be played again.
  await expect(button(page, 'The next one')).toBeDisabled()
  await goTo(19.5)
  await expect.poll(state).toBe('paused')
  await large().getByRole('button', { name: 'Play', exact: true }).click()
  await expect.poll(at).toBeLessThan(5)
  await button(page, 'The one before').click()
  await expect.poll(now).toBe('Wind')
  await goTo(19.5)
  await expect.poll(now).toBe('Waves')
  await expect.poll(state).toBe('playing')
})

test('has steps, speed, another order and a time to stop', async () => {
  await play('Long talk')
  await showLarge()
  await goTo(600)
  await button(page, 'Forward 15 seconds').click()
  await expect.poll(at).toBeGreaterThan(614)
  await button(page, 'Back 15 seconds').click()
  await expect.poll(at).toBeLessThan(605)
  const choice = (name: string) => large().getByRole('radio', { name, exact: true })
  await choice('2x').check()
  const from = await at()
  await page.waitForTimeout(1500)
  expect(await at()).toBeGreaterThan(from + 2)

  const heart = large().getByRole('button', { name: 'Favourite', exact: true })
  await heart.click()
  await expect(heart).toHaveAttribute('aria-pressed', 'true')
  expect(await state()).toBe('playing')

  // The same one goes on when the others change their places.
  await choice('Shuffle').check()
  await expect(large()).toContainText('Order, 1 of 6')
  expect(await at()).toBeGreaterThan(600)
  expect(await state()).toBe('playing')
  await choice('In order').check()

  await choice('After this one').check()
  await goTo(1499)
  await expect.poll(state).toBe('paused')
  expect(await now()).toBe('Long talk')
  await expect(choice('Off')).toBeChecked()
  await large().getByRole('button', { name: 'Play', exact: true }).click()
  await expect.poll(now).toBe('Short song')
})

test('stops after the chosen minutes', async () => {
  await page.clock.install()
  await play('Long talk')
  await showLarge()
  await large().getByRole('radio', { name: '15 min' }).check()
  await page.clock.fastForward('14:00')
  expect(await state()).toBe('playing')
  await page.clock.fastForward('01:01')
  await expect.poll(state).toBe('paused')
  await expect(large().getByRole('radio', { name: 'Off' })).toBeChecked()
})

test('remembers the place in a long recording, also after a new start', async () => {
  await play('Long talk')
  await showLarge()
  await goTo(700)
  await button(page, 'Close').click()
  await line().getByRole('button', { name: 'Stop listening' }).click()
  await expect(line()).toHaveCount(0)
  await app.close()
  await start()
  await play('Long talk')
  await showLarge()
  await expect.poll(at).toBeGreaterThan(699)
  // A short one always begins at its beginning.
  await button(page, 'The next one').click()
  await expect.poll(now).toBe('Short song')
  await goTo(12)
  await button(page, 'Close').click()
  await play('Short song')
  await showLarge()
  expect(await at()).toBeLessThan(5)
})

test('goes on on other pages and beside the clock, and never beside a video', async () => {
  await play('Birds')
  await openSettings(page, 'App')
  await expect(line()).toContainText('Birds')
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.hide())
  await page.waitForTimeout(800)
  expect(await state()).toBe('playing')
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.show())

  // Grabmux itself is silent meanwhile.
  const heard = await listen(page)
  const tell = () =>
    app.evaluate(({ BrowserWindow }) =>
      BrowserWindow.getAllWindows()[0]!.webContents.send('sound:play', 'saved'),
    )
  await tell()
  await page.waitForTimeout(1500)
  expect(await heard()).toEqual([])

  await openPart(page, 'Saved')
  await button(page, 'Watch: Kites').click()
  await expect.poll(() => page.evaluate(() => document.querySelector('video')?.paused)).toBe(false)
  await expect.poll(state).toBe('paused')
  await expect(line()).toHaveCount(0)
  // Listening goes on where the picture was.
  const watched = page.getByRole('slider', { name: 'Position' })
  await expect(watched).toHaveAttribute('aria-valuetext', /of 0:20$/)
  await watched.fill('9')
  await button(page, 'Options').click()
  await menuLine(page, 'Listen only').click()
  await expect(line()).toContainText('Kites')
  await expect(page.locator('video')).toHaveCount(0)
  await showLarge()
  await expect.poll(at).toBeGreaterThan(9)
  // A video is heard alone.
  await expect(large().getByRole('radiogroup', { name: 'Order' })).toHaveCount(0)
})

test('leaves out what is gone, and says so', async () => {
  const copy = fileOf('Birds')
  await play('Short song')
  await showLarge()
  // As if the file was moved while the list was already there.
  await app.evaluate(({ ipcMain }) => {
    ipcMain.removeHandler('history:open')
    ipcMain.handle('history:open', () => null)
  })
  const other = join(folder, 'moved.opus')
  renameSync(copy, other)
  try {
    await button(page, 'The next one').click()
    await expect.poll(now).toBe('Rain')
    await expect(large()).toContainText('Left out, because it was moved or deleted: Birds')
    await expect(large()).toContainText('of 5')
  } finally {
    renameSync(other, copy)
  }
  await button(page, 'Close').click()
  await useMenu(page, 'Rain', 'Remove from list')
  await expect.poll(now).toBe('Wind')
  await expect(await savedTiles(page)).toHaveCount(6)
})

test('pauses when the headphones are pulled out, and may not use a microphone', async () => {
  await play('Birds')
  const change = (left: string[], chosen: string) =>
    page.evaluate(
      ([left, chosen]) => {
        const one = (deviceId: string, groupId: string) => ({
          ...{ deviceId, groupId, kind: 'audiooutput', label: '' },
        })
        const list = [one('default', chosen), ...left.map((id) => one(id, id))]
        navigator.mediaDevices.enumerateDevices = () =>
          Promise.resolve(list as unknown as MediaDeviceInfo[])
        navigator.mediaDevices.dispatchEvent(new Event('devicechange'))
      },
      [left, chosen] as const,
    )
  await change(['speaker', 'headphones'], 'headphones')
  // The user has only chosen the other one.
  await change(['speaker', 'headphones'], 'speaker')
  await change(['speaker', 'headphones'], 'headphones')
  await page.waitForTimeout(300)
  await line()
    .getByRole('button', { name: /^(Play|Pause)$/ })
    .waitFor()
  if ((await state()) === 'paused') await button(page, 'Play').click()
  await expect.poll(state).toBe('playing')
  await change(['speaker'], 'speaker')
  await expect.poll(state).toBe('paused')
  const microphone = page.evaluate(() =>
    navigator.mediaDevices.getUserMedia({ audio: true }).then(
      () => 'allowed',
      () => 'refused',
    ),
  )
  expect(await microphone).toBe('refused')
})
