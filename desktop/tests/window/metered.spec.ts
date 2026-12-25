import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { linkOf } from './fake-details'
import { fakeEngine } from './fake-engine'
import { launchApp, newProfile } from './launch'
import { pasteLink } from './paste'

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
    const button = (name: string) => page.getByRole('button', { name, exact: true })
    const open = (name: string | RegExp) =>
      page.getByRole('navigation').getByRole('button', { name }).click()
    await app.evaluate(({ dialog }, folder) => {
      dialog.showOpenDialog = () => Promise.resolve({ canceled: false, filePaths: [folder] })
    }, newProfile())
    await button('Change folder').click()

    await open('Settings')
    // It is chosen only after the app has stored it, which check() does not wait for.
    const onlyFree = page.getByRole('radio', { name: 'Only without a data limit' })
    await onlyFree.click()
    await expect(onlyFree).toBeChecked()
    await open('Download')

    // A running download moves to the queue and keeps its files.
    await pasteLink(page, linkOf('hangs_00001'))
    await page.getByRole('contentinfo').getByRole('button', { name: 'Download' }).click()
    await expect(page.getByRole('progressbar')).toBeVisible()
    setConnection('costs-data')
    const hold = page.getByRole('region', { name: 'Waiting for the connection' })
    await expect(hold).toContainText('Waiting for a connection without a data limit.')
    await expect(hold).toContainText(/Long video, about/)

    // A new one is read as usual, and waits too.
    await open('Download')
    await pasteLink(page, linkOf('second_0001'))
    await button('Add to queue').click()
    await open(/^Queue/)
    await expect(page.getByRole('button', { name: 'Remove: Second video' })).toBeVisible()
    await page.getByRole('button', { name: 'Move up: Second video' }).click()
    await expect(hold).toContainText(/Second video, about/)
    await hold.getByRole('button', { name: 'Download this one now' }).click()
    await expect(page.getByText('saved and checked')).toHaveCount(1)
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
    await expect(page.getByText('saved and checked')).toHaveCount(2)
    await expect(hold).toHaveCount(0)
  } finally {
    await app.close()
  }
})
