import { existsSync, readFileSync } from 'node:fs'
import { basename } from 'node:path'
import { expect, test } from '@playwright/test'
import { launchApp, newProfile } from './launch'

test('shows the version and opens every licence text', async () => {
  const app = await launchApp()
  try {
    const page = await app.firstWindow()
    await app.evaluate(({ shell }) => {
      const record = globalThis as { opened?: string[] }
      record.opened = []
      shell.openPath = (file) => {
        record.opened!.push(file)
        return Promise.resolve(file.includes('chromium') ? 'No program' : '')
      }
    })
    await page.getByRole('navigation').getByRole('button', { name: 'About' }).click()
    const main = page.getByRole('main')
    await expect(main).toContainText(`Version ${await app.evaluate(({ app }) => app.getVersion())}`)
    await expect(main).toContainText('LGPL-3.0-or-later')
    for (const name of [
      'Read the licence',
      'Read the yt-dlp licence',
      'Read the Deno licence',
      'Read the FFmpeg licence',
      'Read the package notices',
    ]) {
      await main.getByRole('button', { name, exact: true }).click()
    }
    await expect(page.getByRole('alert')).toHaveCount(0)
    await main.getByRole('button', { name: 'Read the Chromium notices' }).click()
    await expect(page.getByRole('alert')).toContainText('could not open this text')

    const opened = (await app.evaluate(() => (globalThis as { opened?: string[] }).opened))!
    expect(opened.map((file) => basename(file))).toEqual([
      'grabmux.txt',
      'yt-dlp.txt',
      'deno.txt',
      'LICENSE.txt',
      'packages.txt',
      'LICENSES.chromium.html',
    ])
    for (const file of opened) expect(existsSync(file), file).toBe(true)
    const packages = readFileSync(opened[4]!, 'utf8')
    for (const name of ['react', 'react-dom', 'zustand', 'zod', 'better-sqlite3', 'electron']) {
      expect(packages).toMatch(new RegExp(`^${name} \\d`, 'm'))
    }
  } finally {
    await app.close()
  }
})

test('shows the permission notice until it is confirmed', async () => {
  const profile = newProfile()
  let app = await launchApp(profile)
  try {
    const page = await app.firstWindow()
    const notice = page.getByRole('region', { name: 'Before you start' })
    await expect(notice).toContainText('Download only videos you own or have permission to save.')
    await notice.getByRole('button', { name: 'I understand' }).click()
    await expect(notice).toHaveCount(0)
  } finally {
    await app.close()
  }
  app = await launchApp(profile)
  try {
    const page = await app.firstWindow()
    await expect(page.getByRole('contentinfo')).toContainText('Save to')
    await expect(page.getByRole('region', { name: 'Before you start' })).toHaveCount(0)
  } finally {
    await app.close()
  }
})
