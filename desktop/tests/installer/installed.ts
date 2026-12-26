import { execFileSync, spawnSync } from 'node:child_process'
import { once } from 'node:events'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { _electron, expect, type ElectronApplication, type Page } from '@playwright/test'
import { openSettings } from '../window/screen'
import updateKeys from '../../update-keys.json' with { type: 'json' }

// The installed Grabmux and its data, for the tests of this folder. They install and remove it for
// this Windows user, so they run only on GitHub's own machines, never on somebody's PC.
if (!process.env['GITHUB_ACTIONS']) {
  throw new Error('This test removes Grabmux and its data. It runs only on GitHub Actions.')
}

export const setup = (version: string) =>
  join(import.meta.dirname, `../../dist/Grabmux-Setup-${version}.exe`)
export const program = join(process.env['LOCALAPPDATA']!, 'Programs', 'grabmux')
export const exe = join(program, 'Grabmux.exe')
export const data = join(process.env['APPDATA']!, 'grabmux')
export const uninstaller = () => join(program, 'Uninstall Grabmux.exe')
export const install = (version: string) => execFileSync(setup(version), ['/S'])

/** The entries in Windows' list of installed apps, for this user or for everyone. */
export const installedApps = (root: 'HKCU' | 'HKLM') =>
  execFileSync('reg', [
    'query',
    `${root}\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall`,
    '/s',
  ]).toString()

export const isRunning = () =>
  execFileSync('tasklist', ['/FI', 'IMAGENAME eq Grabmux.exe']).toString().includes('Grabmux.exe')

export async function endApp() {
  spawnSync('taskkill', ['/F', '/T', '/IM', 'Grabmux.exe'])
  await expect.poll(isRunning, { timeout: 30_000 }).toBe(false)
}

/** Nothing answers here, so the real yt-dlp cannot reach YouTube. */
export const NO_INTERNET = { HTTPS_PROXY: 'http://127.0.0.1:9' }

export async function openApp(args: string[] = []) {
  const app = await _electron.launch({
    executablePath: exe,
    args,
    env: { ...(process.env as Record<string, string>), ...NO_INTERNET },
  })
  const page = await app.firstWindow()
  await expect(page.getByLabel(/^(YouTube|Video) link$/)).toBeVisible()
  return { app, page, version: await app.evaluate(({ app }) => app.getVersion()) }
}

/** What Windows' own window for choosing a file or a folder answers from now on. */
export const answerPicker = (app: ElectronApplication, path: string) =>
  app.evaluate(({ dialog }, path) => {
    dialog.showOpenDialog = () => Promise.resolve({ canceled: false, filePaths: [path] })
  }, path)

export async function chooseFolder(app: ElectronApplication, page: Page, folder: string) {
  await answerPicker(app, folder)
  await page.getByRole('button', { name: 'Change folder' }).click()
  await expect(page.getByText(folder).first()).toBeVisible()
}

/** The first page shows the folder only until something is saved. Settings always names it. */
export async function expectFolder(page: Page, folder: string) {
  await openSettings(page, 'Saving')
  const line = page.getByRole('region', { name: 'Save to', exact: true }).getByRole('button')
  await expect(line).toHaveText(`Save to ${folder}`)
}

/** Makes the installed app look for its new version on this PC instead of on GitHub. */
export const updateFrom = (url: string) => {
  const config = join(program, 'resources', 'app-update.yml')
  expect(readFileSync(config, 'utf8')).toContain('provider: github')
  writeFileSync(config, `provider: generic\nurl: ${url}\nupdaterCacheDirName: grabmux-updater\n`)
}

/** What is offered has no signature of a key that this version knows. */
export async function expectNoUpdate(page: Page) {
  const notice = page.getByRole('region', { name: 'New version' })
  await notice.getByRole('button', { name: 'Download new version' }).click()
  await expect(notice).toContainText('could not make sure', { timeout: 120_000 })
  await expect(notice.getByRole('button', { name: 'Restart and install' })).toHaveCount(0)
}

/** Published versions since the first one with the keys of the owner, which no test has. */
export const wantsSignature = () =>
  Object.values(updateKeys).some(
    (key) => key !== '' && readFileSync(join(program, 'resources', 'app.asar')).includes(key),
  )

/** Presses the buttons of the notice about a new version, and waits for the installer. */
export async function updateItself(app: ElectronApplication, page: Page, version: string) {
  const notice = page.getByRole('region', { name: 'New version' })
  await notice.getByRole('button', { name: 'Download new version' }).click()
  await expect(notice).toContainText('is ready to install', { timeout: 120_000 })
  // Playwright's own close event also waits for the installer, which goes on.
  const closed = once(app.process(), 'exit', { signal: AbortSignal.timeout(30_000) })
  await notice.getByRole('button', { name: 'Restart and install' }).click()
  await closed
  // Also tries again when Windows refuses the list, because an entry in it is just being deleted.
  await expect(() => expect(installedApps('HKCU')).toContain(version)).toPass({ timeout: 180_000 })
  // It opens again by itself.
  await expect.poll(isRunning, { timeout: 60_000 }).toBe(true)
  await endApp()
}
