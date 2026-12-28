import { execFileSync, spawn, spawnSync } from 'node:child_process'
import { once } from 'node:events'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import SqliteDatabase from 'better-sqlite3'
import { startUpdateServer } from '../update-server'
import { aiApp } from '../window/ai-app'
import {
  chooseFolder,
  data,
  endApp,
  exe,
  expectFolder,
  install,
  installedApps,
  isRunning,
  openApp,
  program,
  setup,
  uninstaller,
  updateFrom,
  expectNoUpdate,
  updateItself,
} from './installed'

test.setTimeout(600_000)
test.describe.configure({ mode: 'serial' })

const link = join(process.env['APPDATA']!, 'Microsoft/Windows/Start Menu/Programs/Grabmux.lnk')
/** The installer keeps a copy of itself, to make the next update smaller. */
const ownCopy = join(process.env['LOCALAPPDATA']!, 'grabmux-updater')
const videos = mkdtempSync(join(tmpdir(), 'grabmux-videos-'))
const video = join(videos, 'My video.mkv')

/**
 * The uninstaller goes on in a copy of itself, so its end is seen from its result.
 * Leaving Windows' list of apps is its last step.
 */
const expectRemoved = () =>
  // Also tries again when Windows refuses the list, because an entry in it is just being deleted.
  expect(() => {
    expect(existsSync(program)).toBe(false)
    expect(installedApps('HKCU')).not.toContain('Grabmux')
  }).toPass({ timeout: 60_000 })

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

/** Installs the way a user does, and answers the question about the command for the terminal. */
async function installAndAnswer(answer: 'Yes' | 'No') {
  // A second installer ends without a word while the first one is still there.
  const ended = once(spawn(setup('0.1.1'), { stdio: 'ignore' }), 'exit')
  press(answer, 'use Grabmux in a terminal')
  await expect.poll(isRunning, { timeout: 120_000 }).toBe(true)
  await endApp()
  await ended
}

/** What Windows starts for a grabmux:// address, or '' when nothing is registered. */
function addressCommand(root: 'HKCU' | 'HKLM' = 'HKCU') {
  const key = `${root}\\Software\\Classes\\grabmux\\shell\\open\\command`
  const { stdout } = spawnSync('reg', ['query', key, '/ve'], { encoding: 'utf8' })
  return /REG_SZ\s+(.*)/.exec(stdout)?.[1]?.trim() ?? ''
}
const ownCommand = `"${exe}" -- "%1"`

/** The folders in which this Windows user's terminals look for commands, as Windows keeps them. */
function userPath() {
  const { stdout } = spawnSync('reg', ['query', 'HKCU\\Environment', '/v', 'Path'], {
    encoding: 'utf8',
  })
  return /REG_\w*SZ\s+(.*)/.exec(stdout)?.[1]?.trim() ?? ''
}
const commandFolder = join(program, 'resources', 'command')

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
  await chooseFolder(app, page, videos)
  await app.close()
  writeFileSync(video, 'a saved video')
})

test('Windows opens Grabmux for its address', async () => {
  // It names no video, so YouTube is not contacted.
  execFileSync('cmd', ['/c', 'start', '', 'grabmux://video/none'])
  await expect.poll(isRunning, { timeout: 60_000 }).toBe(true)
  await endApp()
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
  await expectFolder(page, videos)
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

/** The program in the setup file for Claude lies somewhere else, and finds the installed Grabmux. */
async function expectSetupFile() {
  const unpacked = mkdtempSync(join(tmpdir(), 'grabmux-claude-'))
  const tar = join(process.env['SystemRoot']!, 'System32', 'tar.exe')
  execFileSync(tar, ['-xf', join(commandFolder, 'Grabmux.mcpb'), '-C', unpacked])
  const own = spawn(join(unpacked, 'server', 'grabmux.exe'), ['mcp'], { windowsHide: true })
  let said = ''
  own.stdout.on('data', (text: Buffer) => (said += text.toString()))
  const ai = aiApp(
    (line) => void own.stdin.write(`${line}\n`),
    () => said,
  )
  expect(await ai.greet()).toMatchObject({ serverInfo: { version: '0.1.1' } })
  expect(await ai.refusal('search_videos', { words: 'kites' })).toContain('has not allowed')
  own.stdin.end()
}

test('adds the command for the terminal only if the user agrees', async () => {
  const before = userPath()
  expect(before).not.toContain(commandFolder)
  install('0.1.0')
  expect(userPath()).toBe(before)

  await installAndAnswer('No')
  expect(userPath()).toBe(before)

  await installAndAnswer('Yes')
  expect(userPath().split(';').filter(Boolean)).toEqual([
    ...before.split(';').filter(Boolean),
    commandFolder,
  ])
  // An update keeps it.
  execFileSync(setup('0.1.1'), ['/S', '--updated'])
  expect(userPath()).toContain(commandFolder)
  const answer = execFileSync(join(commandFolder, 'grabmux.exe'), ['--version'], {
    encoding: 'utf8',
    timeout: 60_000,
  })
  expect(answer.trim()).toBe('Grabmux 0.1.1')
  const server = spawn(join(commandFolder, 'grabmux.exe'), ['mcp'], { windowsHide: true })
  let said = ''
  server.stdout.on('data', (text: Buffer) => (said += text.toString()))
  const ai = aiApp(
    (line) => void server.stdin.write(`${line}\n`),
    () => said,
  )
  expect(await ai.greet()).toMatchObject({ serverInfo: { version: '0.1.1' } })
  // Off, until the user allows it.
  expect(await ai.refusal('stop_saving', { id: '01234567' })).toContain('has not allowed')
  server.stdin.end()
  await expectSetupFile()
  // Without a window it ends by itself.
  await expect.poll(isRunning, { timeout: 30_000 }).toBe(false)

  execFileSync(uninstaller(), ['/S'])
  await expectRemoved()
  expect(userPath()).toBe(before)
})

test('updates itself only with a signature, opens again and keeps the settings', async () => {
  const name = 'Grabmux-Setup-0.1.1.exe'
  const signed = readFileSync(join(import.meta.dirname, '../../dist/latest.yml'), 'utf8')
  const unsigned = signed.replace(/^grabmuxSignature: .*\n/m, '')
  expect(unsigned).not.toBe(signed)
  const files = new Map([
    ['latest.yml', { data: Buffer.from(unsigned) }],
    [name, { data: readFileSync(setup('0.1.1')) }],
  ])
  const server = await startUpdateServer(files)
  try {
    install('0.1.0')
    updateFrom(server.url)
    const first = await openApp()
    expect(first.version).toBe('0.1.0')
    await expectNoUpdate(first.page)
    expect(server.seen.some(({ path }) => path === name)).toBe(false)
    await first.app.close()

    files.set('latest.yml', { data: Buffer.from(signed) })
    const { app, page } = await openApp()
    await chooseFolder(app, page, videos)
    await updateItself(app, page, '0.1.1')
  } finally {
    server.close()
  }

  expect(addressCommand()).toBe(ownCommand)
  const { app, page, version } = await openApp()
  expect(version).toBe('0.1.1')
  await expectFolder(page, videos)
  await app.close()
})
