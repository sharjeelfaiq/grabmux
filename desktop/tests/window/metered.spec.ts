import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { fakeEngine } from './fake-engine'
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

test('waits while the connection costs data, saves one that was allowed, and goes on by itself', async () => {
  const profile = newProfile()
  const connection = join(profile, 'connection.txt')
  const setConnection = (now: string) => writeFileSync(connection, now)
  setConnection('free')
  const fake = join(profile, 'fake')
  const programs = fakeEngine(fake, {
    hangs_00001: { title: 'Long video', download: 'hang' },
    second_0001: { title: 'Second video' },
  })
  process.env['GRABMUX_TEST_CONNECTION'] = connection
  const app = await launchApp(profile, [], programs).finally(
    () => delete process.env['GRABMUX_TEST_CONNECTION'],
  )
  try {
    const page = await app.firstWindow()
    await saveTo(app, page, newProfile())
    await openSettings(page, 'Internet')
    await page.getByRole('switch', { name: 'Only without a data limit' }).click()
    await expect(page.getByRole('switch', { name: 'Only without a data limit' })).toBeChecked()
    await goHome(page)

    // A running download moves to the queue and keeps its files.
    await download(page, 'hangs_00001')
    await expect(page.getByRole('progressbar')).toBeVisible()
    setConnection('costs-data')
    const hold = page.getByRole('region', { name: 'Waiting for the connection' })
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
    setConnection('free')
    await expect(await savedTiles(page)).toHaveCount(2)
    await openPart(page, 'Downloading')
    await expect(hold).toHaveCount(0)
  } finally {
    await app.close()
  }
})
