import { execFileSync, spawn, spawnSync } from 'node:child_process'
import { once } from 'node:events'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { _electron, expect, test, type ElectronApplication, type Page } from '@playwright/test'
import SqliteDatabase from 'better-sqlite3'
import { startUpdateServer } from '../update-server'

// Installs, upgrades and removes the real Grabmux and its data for this Windows user.
// It runs only on GitHub's own machines, never on somebody's PC.
if (!process.env['GITHUB_ACTIONS']) {
  throw new Error('This test removes Grabmux and its data. It runs only on GitHub Actions.')
}
test.setTimeout(600_000)
test.describe.configure({ mode: 'serial' })

const setup = (version: string) =>
  join(import.meta.dirname, `../../dist/Grabmux-Setup-${version}.exe`)
const program = join(process.env['LOCALAPPDATA']!, 'Programs', 'grabmux')
const exe = join(program, 'Grabmux.exe')
const data = join(process.env['APPDATA']!, 'grabmux')
const link = join(process.env['APPDATA']!, 'Microsoft/Windows/Start Menu/Programs/Grabmux.lnk')
/** The installer keeps a copy of itself, to make the next update smaller. */
const ownCopy = join(process.env['LOCALAPPDATA']!, 'grabmux-updater')
const videos = mkdtempSync(join(tmpdir(), 'grabmux-videos-'))
const video = join(videos, 'My video.mkv')

const install = (version: string) => execFileSync(setup(version), ['/S'])
const uninstaller = () => join(program, 'Uninstall Grabmux.exe')
/**
 * The uninstaller goes on in a copy of itself, so its end is seen from its result.
 * Leaving Windows' list of apps is its last step.
 */
const expectRemoved = () =>
  expect
    .poll(() => existsSync(program) || installedApps('HKCU').includes('Grabmux'), {
      timeout: 60_000,
    })
    .toBe(false)

function press(button: string, text: string) {
  const script = join(import.meta.dirname, 'press-button.ps1')
  const options = ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', script]
  execFileSync('powershell', [...options, '-Button', button, '-Text', text], { stdio: 'inherit' })
}

/** Uninstalls the way a user does, and answers the question about the data. */
async function uninstall(deleteData: 'Yes' | 'No') {
  spawn(uninstaller(), { detached: true, stdio: 'ignore' }).unref()
  press('OK', 'uninstall Grabmux')
  press(deleteData, 'Also delete the settings')
  await expectRemoved()
}

/** The entries in Windows' list of installed apps, for this user or for everyone. */
const installedApps = (root: 'HKCU' | 'HKLM') =>
  execFileSync('reg', [
    'query',
    `${root}\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall`,
    '/s',
  ]).toString()

/** What Windows starts for a grabmux:// address, or '' when nothing is registered. */
function addressCommand(root: 'HKCU' | 'HKLM' = 'HKCU') {
  const key = `${root}\\Software\\Classes\\grabmux\\shell\\open\\command`
  const { stdout } = spawnSync('reg', ['query', key, '/ve'], { encoding: 'utf8' })
  return /REG_SZ\s+(.*)/.exec(stdout)?.[1]?.trim() ?? ''
}
const ownCommand = `"${exe}" -- "%1"`

const isRunning = () =>
  execFileSync('tasklist', ['/FI', 'IMAGENAME eq Grabmux.exe']).toString().includes('Grabmux.exe')

async function openApp() {
  const app = await _electron.launch({ executablePath: exe })
  const page = await app.firstWindow()
  await expect(page.getByRole('group', { name: 'Save folder' })).toContainText('Save to')
  return { app, page, version: await app.evaluate(({ app }) => app.getVersion()) }
}

async function chooseFolder(app: ElectronApplication, page: Page) {
  await app.evaluate(({ dialog }, folder) => {
    dialog.showOpenDialog = () => Promise.resolve({ canceled: false, filePaths: [folder] })
  }, videos)
  await page.getByRole('button', { name: 'Change folder' }).click()
  await expect(page.getByRole('group', { name: 'Save folder' })).toContainText(videos)
}

test('installs for this user only, without asking for administrator rights', async () => {
  expect(readFileSync(setup('0.1.0')).includes('level="asInvoker"')).toBe(true)
  install('0.1.0')
  for (const file of [
    'yt-dlp/yt-dlp.exe',
    'deno/deno.exe',
    'ffmpeg/ffmpeg.exe',
    'ffmpeg/ffprobe.exe',
  ]) {
    expect(existsSync(join(program, 'resources/engines', file)), file).toBe(true)
  }
  expect(existsSync(link)).toBe(true)
  expect(installedApps('HKCU')).toContain('Grabmux')
  expect(installedApps('HKLM')).not.toContain('Grabmux')
  expect(addressCommand()).toBe(ownCommand)
  expect(addressCommand('HKLM')).toBe('')

  const { app, page, version } = await openApp()
  expect(version).toBe('0.1.0')
  await chooseFolder(app, page)
  await app.close()
  writeFileSync(video, 'a saved video')
})

test('Windows opens Grabmux for its address', async () => {
  // It names no video, so YouTube is not contacted.
  execFileSync('cmd', ['/c', 'start', '', 'grabmux://video/none'])
  await expect.poll(isRunning, { timeout: 60_000 }).toBe(true)
  execFileSync('taskkill', ['/F', '/T', '/IM', 'Grabmux.exe'])
  await expect.poll(isRunning).toBe(false)
})

test('an upgrade keeps settings and history', async () => {
  const add = new SqliteDatabase(join(data, 'grabmux.db'))
  add
    .prepare(
      'INSERT INTO downloads (video_id, title, quality, file_path, finished_at) VALUES (?, ?, ?, ?, ?)',
    )
    .run('sample_0001', 'My video', 'best', video, '2026-12-22')
  add.close()
  install('0.1.1')
  expect(addressCommand()).toBe(ownCommand)
  const { app, page, version } = await openApp()
  expect(version).toBe('0.1.1')
  await expect(page.getByRole('group', { name: 'Save folder' })).toContainText(videos)
  await app.close()
  const database = new SqliteDatabase(join(data, 'grabmux.db'), { readonly: true })
  expect(database.prepare('SELECT title FROM downloads').pluck().all()).toEqual(['My video'])
  database.close()
})

test('uninstalling asks about the data and never deletes a video', async () => {
  await uninstall('No')
  expect(addressCommand()).toBe('')
  expect(existsSync(link)).toBe(false)
  expect(existsSync(ownCopy)).toBe(false)
  expect(existsSync(join(data, 'grabmux.db'))).toBe(true)

  install('0.1.1')
  await uninstall('Yes')
  await expect.poll(() => existsSync(data), { timeout: 30_000 }).toBe(false)
  expect(readFileSync(video, 'utf8')).toBe('a saved video')
})

test('a silent uninstall asks nothing and keeps the data', async () => {
  install('0.1.1')
  mkdirSync(data, { recursive: true })
  execFileSync(uninstaller(), ['/S'])
  await expectRemoved()
  expect(addressCommand()).toBe('')
  expect(existsSync(data)).toBe(true)
})

test('updates itself to a newer version, opens again and keeps the settings', async () => {
  const name = 'Grabmux-Setup-0.1.1.exe'
  const server = await startUpdateServer(
    new Map([
      ['latest.yml', { data: readFileSync(join(import.meta.dirname, '../../dist/latest.yml')) }],
      [name, { data: readFileSync(setup('0.1.1')) }],
    ]),
  )
  try {
    install('0.1.0')
    // The only change to the installed app: it looks here instead of on GitHub.
    const config = join(program, 'resources', 'app-update.yml')
    expect(readFileSync(config, 'utf8')).toContain('provider: github')
    writeFileSync(
      config,
      `provider: generic\nurl: ${server.url}\nupdaterCacheDirName: grabmux-updater\n`,
    )

    const { app, page, version } = await openApp()
    expect(version).toBe('0.1.0')
    await chooseFolder(app, page)
    const notice = page.getByRole('region', { name: 'New version' })
    await notice.getByRole('button', { name: 'Download new version' }).click()
    await expect(notice).toContainText('is ready to install', { timeout: 120_000 })
    // Playwright's own close event also waits for the installer, which goes on.
    const closed = once(app.process(), 'exit', { signal: AbortSignal.timeout(30_000) })
    await notice.getByRole('button', { name: 'Restart and install' }).click()
    await closed
  } finally {
    server.close()
  }

  await expect.poll(() => installedApps('HKCU'), { timeout: 120_000 }).toContain('0.1.1')
  await expect.poll(isRunning, { timeout: 60_000 }).toBe(true)
  execFileSync('taskkill', ['/F', '/T', '/IM', 'Grabmux.exe'])
  await expect.poll(isRunning).toBe(false)
  expect(addressCommand()).toBe(ownCommand)
  const { app, page, version } = await openApp()
  expect(version).toBe('0.1.1')
  await expect(page.getByRole('group', { name: 'Save folder' })).toContainText(videos)
  await app.close()
})
