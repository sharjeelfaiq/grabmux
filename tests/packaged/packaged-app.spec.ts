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
    await expect(page.getByRole('navigation', { name: 'Pages' })).toBeVisible()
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
    'licences/grabmux.txt',
    'licences/packages.txt',
    '../LICENSES.chromium.html',
  ]) {
    expect(existsSync(join(folder, 'resources', file)), file).toBe(true)
  }
  const database = new SqliteDatabase(join(profile, 'grabmux.db'), { readonly: true })
  expect(database.pragma('user_version', { simple: true })).toBeGreaterThan(0)
  database.close()
})
