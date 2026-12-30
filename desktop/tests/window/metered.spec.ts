import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test, type ElectronApplication } from '@playwright/test'
import { fakeEngine } from './fake-engine'
import { listen } from './heard'
import { launchApp, newProfile } from './launch'
import {
  addToQueue,
  download,
  goHome,
  openSettings,
  savedTiles,
  saveTo,
  useMenu,
  openPart,
} from './screen'

/** The app with a connection that the test chooses. */
async function openWith(fakes: Parameters<typeof fakeEngine>[1], first: string) {
  const profile = newProfile()
  const connection = join(profile, 'connection.txt')
  const setConnection = (now: string) => writeFileSync(connection, now)
  setConnection(first)
  const fake = join(profile, 'fake')
  process.env['GRABMUX_TEST_CONNECTION'] = connection
  const app = await launchApp(profile, [], fakeEngine(fake, fakes)).finally(
    () => delete process.env['GRABMUX_TEST_CONNECTION'],
  )
  return { app, fake, setConnection }
}

async function saveOnlyWithoutLimit(app: ElectronApplication) {
  const page = await app.firstWindow()
  await saveTo(app, page, newProfile())
  await openSettings(page, 'Internet')
  const only = page.getByRole('switch', { name: 'Download only without a data limit' })
  await only.click()
  await expect(only).toBeChecked()
  await goHome(page)
  return { page, hold: page.getByRole('region', { name: 'Waiting for the connection' }) }
}

test('says at once that a download has to wait, wherever the user was', async () => {
  const { app } = await openWith({ first_00001: { title: 'First video' } }, 'costs-data')
  try {
    const { page, hold } = await saveOnlyWithoutLimit(app)
    await download(page, 'first_00001')
    await expect(hold).toContainText(/First video, about/)
    await hold.getByRole('button', { name: 'Download this one now' }).click()
    await expect(await savedTiles(page)).toHaveCount(1)
  } finally {
    await app.close()
  }
})

test('waits while the connection costs data, saves one that was allowed, and goes on by itself', async () => {
  const fakes = {
    hangs_00001: { title: 'Long video', download: 'hang' as const },
    second_0001: { title: 'Second video' },
  }
  const { app, fake, setConnection } = await openWith(fakes, 'free')
  try {
    const { page, hold } = await saveOnlyWithoutLimit(app)
    const heard = await listen(page)

    // A running download moves to the queue and keeps its files.
    await download(page, 'hangs_00001')
    await expect(page.getByRole('progressbar')).toBeVisible()
    setConnection('costs-data')
    await expect(hold).toContainText('Waiting for a connection without a data limit.')
    await expect(hold).toContainText(/Long video, about/)

    // A new one is read as usual, and waits too.
    await addToQueue(page, 'second_0001')
    await useMenu(page, 'Second video', 'Move up')
    await expect(hold).toContainText(/Second video, about/)
    await hold.getByRole('button', { name: 'Download this one now' }).click()
    await expect(await savedTiles(page)).toHaveCount(1)
    await openPart(page, 'Downloading')
    await expect(hold).toContainText('Long video')

    setConnection('none')
    await expect(hold).toContainText('There is no connection now.')
    await expect(hold.getByRole('button')).toHaveCount(0)

    const videos = JSON.parse(readFileSync(join(fake, 'videos.json'), 'utf8')) as object
    writeFileSync(
      join(fake, 'videos.json'),
      JSON.stringify({ ...videos, hangs_00001: { title: 'Long video' } }),
    )
    // It goes on by itself, so nobody is called.
    expect(await heard()).toEqual([])
    setConnection('free')
    await expect(await savedTiles(page)).toHaveCount(2)
    await expect.poll(heard).toEqual(['saved'])
    await openPart(page, 'Downloading')
    await expect(hold).toHaveCount(0)
  } finally {
    await app.close()
  }
})
