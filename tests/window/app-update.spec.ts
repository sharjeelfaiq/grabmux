import { randomBytes, randomUUID } from 'node:crypto'
import { once } from 'node:events'
import { readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { describeVersion, startUpdateServer, type Files } from '../update-server'
import { linkOf } from './fake-details'
import { fakeEngine } from './fake-engine'
import { launchApp, newProfile } from './launch'
import { pasteLink } from './paste'

// electron-updater runs for real against a server on this PC. Installing is tested in
// tests/installer, because it changes the PC.

const NAME = 'Grabmux-Setup-9.9.9.exe'
const ONLY_THIS_PC = '--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1'
let files: Files
let server: Awaited<ReturnType<typeof startUpdateServer>>
let app: ElectronApplication
let page: Page
let cache: string

test.beforeEach(async () => {
  const data = randomBytes(200_000)
  files = new Map([
    [NAME, { data, pieceDelay: 450 }],
    ['latest.yml', { data: describeVersion('9.9.9', NAME, data) }],
  ])
  server = await startUpdateServer(files)
  cache = `grabmux-test-${randomUUID()}`
})
test.afterEach(async () => {
  await app.close()
  server.close()
  rmSync(join(process.env['LOCALAPPDATA']!, cache), { recursive: true, force: true })
})

async function open(programs?: string) {
  const config = join(newProfile(), 'app-update.yml')
  writeFileSync(config, `provider: generic\nurl: ${server.url}\nupdaterCacheDirName: ${cache}\n`)
  process.env['GRABMUX_TEST_APP_UPDATE'] = config
  try {
    app = await launchApp(newProfile(), [ONLY_THIS_PC], programs)
  } finally {
    delete process.env['GRABMUX_TEST_APP_UPDATE']
  }
  page = await app.firstWindow()
}
const openPage = (name: string) =>
  page.getByRole('navigation').getByRole('button', { name }).click()
const button = (name: string) => page.getByRole('main').getByRole('button', { name })

test('offers a new version, and never restarts during a download', async () => {
  await open(fakeEngine(join(newProfile(), 'engine'), { hangs_00001: { download: 'hang' } }))
  const notice = page.getByRole('region', { name: 'New version' })
  // The first start on a busy PC can be slow. After a failed check the notice never appears.
  await expect(notice).toContainText('Grabmux 9.9.9 is available.', { timeout: 20_000 })
  expect(server.seen.some(({ path }) => path === NAME)).toBe(false)

  await notice.getByRole('button', { name: 'Download new version' }).click()
  await expect(notice).toContainText(/Downloading Grabmux 9\.9\.9: [1-9]\d?%/)
  await expect(notice).toContainText('Grabmux 9.9.9 is ready to install.')
  // The number that electron-updater makes for each PC is not sent.
  expect(new Set(server.seen.map(({ id }) => id))).toEqual(new Set(['none']))
  await notice.getByRole('button', { name: 'Not now' }).click()
  await expect(notice).toHaveCount(0)

  // Never the user's own Downloads folder.
  const folder = newProfile()
  await app.evaluate(({ dialog }, folder) => {
    dialog.showOpenDialog = () => Promise.resolve({ canceled: false, filePaths: [folder] })
  }, folder)
  await page.getByRole('button', { name: 'Change folder' }).click()
  await expect(page.getByRole('group', { name: 'Save folder' })).toContainText(folder)
  await pasteLink(page, linkOf('hangs_00001'))
  await page.getByRole('contentinfo').getByRole('button', { name: 'Download' }).click()
  await expect(page.getByRole('region', { name: 'Download progress' })).toContainText('%')
  await openPage('Settings')
  await button('Restart and install').click()
  await expect(page.getByRole('main')).toContainText('A video is downloading.')
  await openPage('Download')
  await page.getByRole('button', { name: 'Cancel download' }).click()
  await page.getByRole('button', { name: 'Stop and delete files' }).click()
  await expect(page.getByRole('status').first()).toContainText('stopped')
})

test('closes itself and starts the installer', async () => {
  // A small Windows program that ends at once stands in for the installer.
  const data = readFileSync(join(process.env['SystemRoot']!, 'System32', 'where.exe'))
  files.set(NAME, { data })
  files.set('latest.yml', { data: describeVersion('9.9.9', NAME, data) })
  await open()
  await openPage('Settings')
  await button('Download new version').click()
  const closed = once(app.process(), 'exit', { signal: AbortSignal.timeout(10_000) })
  await button('Restart and install').click()
  await closed
})

test('refuses a damaged file', async () => {
  files.set(NAME, { data: randomBytes(200_000) })
  await open()
  await openPage('Settings')
  await button('Download new version').click()
  await expect(page.getByRole('main')).toContainText('Version 9.9.9 could not be downloaded.')
  await expect(button('Restart and install')).toHaveCount(0)
})

test('mentions a failed check only in Settings, and can check again', async () => {
  const saved = files.get('latest.yml')!
  files.delete('latest.yml')
  await open()
  await openPage('Settings')
  await expect(page.getByRole('main')).toContainText('could not check for a new version')
  await openPage('Download')
  await expect(page.getByRole('region', { name: 'New version' })).toHaveCount(0)
  await expect(page.getByRole('main')).not.toContainText('could not check')
  await openPage('Settings')
  files.set('latest.yml', saved)
  await button('Check for a new version').click()
  await expect(page.getByRole('main')).toContainText('Grabmux 9.9.9 is available.')
})
