import { generateKeyPairSync, randomBytes, randomUUID, sign } from 'node:crypto'
import { once } from 'node:events'
import { readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { signedText } from '../../src/main/app/update-signature'
import { describeVersion, startUpdateServer, type Files } from '../update-server'
import { fakeEngine } from './fake-engine'
import { launchApp, newProfile } from './launch'
import { download, goHome, lastDownload, now, openPart, openSettings, saveTo, stop } from './screen'

// electron-updater runs for real against a server on this PC. Installing is tested in
// tests/installer, because it changes the PC.

const NAME = 'Grabmux-Setup-9.9.9.exe'
const ONLY_THIS_PC = '--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1'
let files: Files
let server: Awaited<ReturnType<typeof startUpdateServer>>
let app: ElectronApplication
let page: Page
let cache: string
let keys: string

const [first, spare] = [generateKeyPairSync('ed25519'), generateKeyPairSync('ed25519')]
const text = ({ publicKey }: typeof first) =>
  publicKey.export({ type: 'spki', format: 'der' }).toString('base64')

/** latest.yml of a release, signed as scripts/sign-release.ts does it. */
function describe(data: Buffer, signed = '9.9.9') {
  const usual = describeVersion('9.9.9', NAME, data).toString()
  const sha512 = /^sha512: (.*)$/m.exec(usual)![1]!
  const signature = sign(null, signedText({ version: signed, sha512 }), first.privateKey)
  return { data: Buffer.from(`${usual}grabmuxSignature: ${signature.toString('base64')}\n`) }
}

test.beforeEach(async () => {
  const data = randomBytes(200_000)
  files = new Map<string, { data: Buffer; pieceDelay?: number }>([
    [NAME, { data, pieceDelay: 450 }],
    ['latest.yml', describe(data)],
  ])
  server = await startUpdateServer(files)
  cache = `grabmux-test-${randomUUID()}`
  keys = join(newProfile(), 'keys.json')
  writeFileSync(keys, JSON.stringify({ first: text(first), spare: text(spare) }))
})
test.afterEach(async () => {
  await app.close()
  server.close()
  rmSync(join(process.env['LOCALAPPDATA']!, cache), { recursive: true, force: true })
})

async function open(programs?: string, hasTestKeys = true) {
  const config = join(newProfile(), 'app-update.yml')
  writeFileSync(config, `provider: generic\nurl: ${server.url}\nupdaterCacheDirName: ${cache}\n`)
  process.env['GRABMUX_TEST_APP_UPDATE'] = config
  if (hasTestKeys) process.env['GRABMUX_TEST_UPDATE_KEYS'] = keys
  try {
    app = await launchApp(newProfile(), [ONLY_THIS_PC], programs)
  } finally {
    delete process.env['GRABMUX_TEST_APP_UPDATE']
    delete process.env['GRABMUX_TEST_UPDATE_KEYS']
  }
  page = await app.firstWindow()
}
const inSettings = (name: string) => page.getByRole('main').getByRole('button', { name })

test('offers a new version, and never restarts during a download', async () => {
  await open(
    fakeEngine(join(newProfile(), 'engine'), {
      hangs_00001: { title: 'Endless video', download: 'hang' },
    }),
  )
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

  await saveTo(app, page, newProfile())
  await download(page, 'hangs_00001')
  await expect(now(page)).toContainText('%')
  await openSettings(page, 'App', 'Updates and versions')
  await inSettings('Restart and install').click()
  await expect(page.getByRole('main')).toContainText('A video is downloading.')
  await goHome(page)
  await openPart(page, 'Downloading')
  await stop(page, 'Endless video')
  await expect(lastDownload(page)).toContainText('stopped')
})

test('closes itself and starts the installer', async () => {
  // A small Windows program that ends at once stands in for the installer.
  const data = readFileSync(join(process.env['SystemRoot']!, 'System32', 'where.exe'))
  files.set(NAME, { data })
  files.set('latest.yml', describe(data))
  await open()
  await openSettings(page, 'App', 'Updates and versions')
  await inSettings('Download new version').click()
  const closed = once(app.process(), 'exit', { signal: AbortSignal.timeout(10_000) })
  await inSettings('Restart and install').click()
  await closed
})

test('refuses a damaged file', async () => {
  files.set(NAME, { data: randomBytes(200_000) })
  await open()
  await openSettings(page, 'App', 'Updates and versions')
  await inSettings('Download new version').click()
  await expect(page.getByRole('main')).toContainText('Version 9.9.9 could not be downloaded, and')
  await expect(inSettings('Restart and install')).toHaveCount(0)
})

const refused: [string, (data: Buffer) => { data: Buffer }, boolean][] = [
  ['with a signature for 9.9.8', (data) => describe(data, '9.9.8'), true],
  ['without a signature', (data) => ({ data: describeVersion('9.9.9', NAME, data) }), true],
  // The app as people get it, with the keys of update-keys.json.
  ['that the owner has not signed', describe, false],
]
for (const [what, latest, hasTestKeys] of refused) {
  test(`refuses a version ${what}`, async () => {
    files.set('latest.yml', latest(files.get(NAME)!.data))
    await open(undefined, hasTestKeys)
    await openSettings(page, 'App', 'Updates and versions')
    await inSettings('Download new version').click()
    await expect(page.getByRole('main')).toContainText('could not make sure that version 9.9.9')
    await expect(inSettings('Restart and install')).toHaveCount(0)
    expect(server.seen.some(({ path }) => path === NAME)).toBe(false)
  })
}

test('mentions a failed check only in Settings, and can check again', async () => {
  const saved = files.get('latest.yml')!
  files.delete('latest.yml')
  await open()
  await openSettings(page, 'App', 'Updates and versions')
  await expect(page.getByRole('main')).toContainText('could not check for a new version')
  await goHome(page)
  await expect(page.getByRole('region', { name: 'New version' })).toHaveCount(0)
  await expect(page.getByRole('main')).not.toContainText('could not check')
  await openSettings(page, 'App', 'Updates and versions')
  files.set('latest.yml', saved)
  await inSettings('Check for a new version').click()
  await expect(page.getByRole('main')).toContainText('Grabmux 9.9.9 is available.')
})
