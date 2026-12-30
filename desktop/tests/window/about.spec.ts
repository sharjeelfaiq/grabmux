import { existsSync, readFileSync } from 'node:fs'
import { basename } from 'node:path'
import { expect, test } from '@playwright/test'
import { launchApp, newProfile } from './launch'
import { openSettings, saveFolder } from './screen'
import { SITES } from '../../../shared/src/facts/sites/sites'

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
    await openSettings(page, 'App', 'Updates and versions')
    const main = page.getByRole('main')
    await expect(main).toContainText(`Version ${await app.evaluate(({ app }) => app.getVersion())}`)
    await openSettings(page, 'Help')
    await main.getByRole('button', { name: 'About and licences' }).click()
    await expect(main).toContainText('LGPL-3.0-or-later')
    for (const name of [
      'Read the licence',
      /^Read the yt-dlp licence: /,
      /^Read the Deno licence: /,
      /^Read the FFmpeg licence: /,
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
      'ffmpeg.txt',
      'packages.txt',
      'LICENSES.chromium.html',
    ])
    for (const file of opened) expect(existsSync(file), file).toBe(true)
    const ffmpeg = readFileSync(opened[3]!, 'utf8')
    for (const name of ['GNU LESSER GENERAL PUBLIC LICENSE', 'dav1d', 'OpenH264', 'SVT-AV1']) {
      expect(ffmpeg).toContain(name)
    }
    const packages = readFileSync(opened[4]!, 'utf8')
    for (const name of ['react', 'react-dom', 'zustand', 'zod', 'better-sqlite3', 'electron']) {
      expect(packages).toMatch(new RegExp(`^${name} \\d`, 'm'))
    }
    await main.getByRole('button', { name: 'Back to Settings' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Settings' })).toBeVisible()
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
    await expect(saveFolder(page)).toContainText('Goes to')
    await expect(page.getByRole('region', { name: 'Before you start' })).toHaveCount(0)
  } finally {
    await app.close()
  }
})

test('lists the sites with what works and when each was tried', async () => {
  const app = await launchApp()
  try {
    const page = await app.firstWindow()
    await openSettings(page, 'Help')
    await page.getByRole('button', { name: 'Which sites work' }).click()
    const main = page.getByRole('main')
    await expect(main.getByRole('heading', { name: 'Which sites work' })).toBeVisible()
    await expect(main.getByRole('button', { expanded: false })).toHaveText(Object.values(SITES))
    await expect(main.getByRole('heading', { name: 'Sites that nobody tested' })).toBeVisible()
    await main.getByRole('button', { name: 'YouTube', exact: true }).click()
    await expect(main).toContainText('Works: Videos and Shorts')
    // Several can stay open, to compare them.
    await main.getByRole('button', { name: 'Vimeo', exact: true }).click()
    await expect(main.getByText('Does not work: ')).toHaveCount(2)
    const search = main.getByRole('searchbox', { name: 'Search untested sites' })
    await search.fill('9gag')
    await expect(main.getByRole('status')).toHaveText('Not tested with Grabmux.9gag')
    await search.fill('youtube')
    await expect(main.getByRole('status')).toContainText('No untested site has this name.')
    await main.getByRole('button', { name: 'Back to Settings' }).click()
    await expect(main.getByRole('heading', { name: 'Settings' })).toBeVisible()
    // In the group where the user was.
    await expect(main.getByRole('region', { name: 'Help', exact: true })).toBeVisible()
  } finally {
    await app.close()
  }
})
