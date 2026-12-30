import { existsSync, mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { _electron, expect, test } from '@playwright/test'
import SqliteDatabase from 'better-sqlite3'

const folder = join(import.meta.dirname, '../../dist/win-unpacked')

test('the packaged app opens, includes its programs and creates its database', async () => {
  const profile = mkdtempSync(join(tmpdir(), 'grabmux-packaged-'))
  const app = await _electron.launch({
    executablePath: join(folder, 'Grabmux.exe'),
    args: [`--user-data-dir=${profile}`],
  })
  try {
    const page = await app.firstWindow()
    await expect(page.getByLabel(/^(YouTube|Video) link$/)).toBeVisible()
    expect(await app.evaluate(({ app }) => app.isPackaged)).toBe(true)
  } finally {
    await app.close()
  }
  // Without build/icon.ico, electron-builder quietly uses Electron's icon.
  const icon = readFileSync(join(import.meta.dirname, '../../build/icon.ico'))
  const largest = icon.subarray(icon.lastIndexOf('\x89PNG', undefined, 'latin1'))
  expect(largest.length).toBeGreaterThan(1000)
  expect(readFileSync(join(folder, 'Grabmux.exe')).includes(largest)).toBe(true)
  for (const file of [
    'engines/yt-dlp/yt-dlp.exe',
    'engines/deno/deno.exe',
    'engines/ffmpeg/ffprobe.exe',
    'engines/ffmpeg/LICENSE.txt',
    'engines/licences/yt-dlp.txt',
    'engines/licences/deno.txt',
    'engines/licences/ffmpeg.txt',
    'licences/grabmux.txt',
    'licences/packages.txt',
    'command/grabmux.exe',
    'command/Grabmux.mcpb',
    '../LICENSES.chromium.html',
  ]) {
    expect(existsSync(join(folder, 'resources', file)), file).toBe(true)
  }
  const database = new SqliteDatabase(join(profile, 'grabmux.db'), { readonly: true })
  expect(database.pragma('user_version', { simple: true })).toBeGreaterThan(0)
  database.close()
})

test('the packaged app reads an address the way the installer passes it on', async () => {
  const profile = mkdtempSync(join(tmpdir(), 'grabmux-packaged-'))
  const app = await _electron.launch({
    executablePath: join(folder, 'Grabmux.exe'),
    // What follows "--" is never an option, whatever a website puts into the address.
    args: [`--user-data-dir=${profile}`, '--', 'grabmux://video/sample_0001', '--mute-audio'],
    // Nothing answers here, so the real yt-dlp cannot reach YouTube.
    env: { ...(process.env as Record<string, string>), HTTPS_PROXY: 'http://127.0.0.1:9' },
  })
  try {
    const page = await app.firstWindow()
    await expect(page.getByLabel(/^(YouTube|Video) link$/)).toHaveValue(
      'https://www.youtube.com/watch?v=sample_0001',
    )
    expect(await app.evaluate(({ app }) => app.commandLine.hasSwitch('mute-audio'))).toBe(false)
  } finally {
    await app.close()
  }
})
