import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import type { IncomingMessage } from 'node:http'
import { tmpdir } from 'node:os'
import { extname, join } from 'node:path'
import { afterAll, beforeAll, beforeEach, expect, it, onTestFinished } from 'vitest'
import { Backend } from '../../src/main/backend/backend'
import { openDatabase } from '../../src/main/database/open-database'
import { SettingsStore } from '../../src/main/database/settings'
import type { Programs } from '../../src/main/engines/store'
import type { DownloadEvent } from '../../../shared/src/api'
import { testOptions } from './backend-options'
import { serveLocalVideo, type LocalVideo } from './local-video'

const best = { videoId: 'localvid_01', quality: { kind: 'best' } } as const
let root: string
let local: LocalVideo

beforeAll(async () => {
  root = mkdtempSync(join(tmpdir(), 'grabmux-folders-'))
  local = await serveLocalVideo(join(root, 'server'))
})
beforeEach(() => void (local.requests.length = 0))
afterAll(() => {
  local.server.close()
  rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })
})

const makeFolder = (name: string) => {
  mkdirSync(join(root, name))
  return join(root, name)
}

async function createBackend(saveFolder: string, nextFolder = saveFolder) {
  const events: DownloadEvent[] = []
  const engine = { programs: local.programs }
  const backend = new Backend({
    ...testOptions,
    programs: () => Promise.resolve(engine.programs),
    settings: new SettingsStore(openDatabase(':memory:'), saveFolder),
    pickFolder: () => Promise.resolve(nextFolder),
    logFolder: join(root, 'logs'),
    send: (event) => events.push(event),
  })
  onTestFinished(() => backend.stopEverything())
  await backend['video:details']({ text: 'https://youtu.be/localvid_01' })
  const run = async () => {
    events.length = 0
    const reply = await backend['download:start'](best)
    if (!reply.ok) throw new Error(reply.message)
    await expect
      .poll(() => events.at(-1)?.type, { timeout: 30_000 })
      .toMatch(/finished|failed|cancelled/)
    return events.at(-1)!
  }
  return { backend, engine, run }
}

/** Calls the action when the server is asked for the given file. */
function onRequest(file: string, action: () => void) {
  const listener = (request: IncomingMessage) => {
    if (request.url !== `/${file}`) return
    local.server.off('request', listener)
    action()
  }
  local.server.prependListener('request', listener)
  onTestFinished(() => void local.server.off('request', listener))
}

const paused = (kind: string) => ({ type: 'failed', failure: { kind }, canResume: true })

it('continues in another folder after the drive was full', async () => {
  const full = makeFolder('full')
  const roomy = makeFolder('roomy')
  const { backend, engine, run } = await createBackend(full, roomy)
  // A drive cannot be filled safely in a test, so this repeats what yt-dlp prints then.
  const script = join(root, 'full.mjs')
  writeFileSync(
    script,
    `import { copyFileSync, writeFileSync } from 'node:fs'
     console.log('[info] localvid_01: Downloading 1 format(s): 243+251')
     copyFileSync(${JSON.stringify(join(root, 'server', 'vp9.webm'))}, 'video.f243.webm')
     writeFileSync('video.f251.webm.part', '')
     console.error('ERROR: unable to write data: [Errno 28] No space left on device')
     process.exitCode = 1`,
  )
  const fake: Programs['ytDlp'] = { path: process.execPath, version: '1', leadingArgs: [script] }
  engine.programs = { ...local.programs, ytDlp: fake }
  expect(await run()).toMatchObject(paused('disk-full'))
  // Nothing in the save folder looks like a finished video.
  expect(readdirSync(full).map((name) => extname(name))).not.toContain('.mkv')

  engine.programs = local.programs
  await backend['folder:choose']()
  expect(await run()).toMatchObject({ type: 'finished' })
  expect(local.requests).toEqual(['opus.webm'])
  expect(readdirSync(full)).toEqual([])
  expect(readdirSync(roomy)).toEqual(['Local clip [localvid_01].mkv'])
})

it('continues when a read-only folder can be used again', async () => {
  const folder = makeFolder('read-only')
  const { run } = await createBackend(folder)
  const everyone = '*S-1-1-0'
  const unlock = () => execFileSync('icacls', [folder, '/remove:d', everyone], { stdio: 'ignore' })
  onTestFinished(() => void unlock())
  onRequest('opus.webm', () => {
    // No new files in the save folder itself, which is where the finished video goes.
    execFileSync('icacls', [folder, '/deny', `${everyone}:(WD,AD)`], { stdio: 'ignore' })
  })
  expect(await run()).toMatchObject(paused('folder'))
  expect(readdirSync(folder)).toEqual([expect.stringMatching(/^\.grabmux-/)])

  unlock()
  local.requests.length = 0
  expect(await run()).toMatchObject({ type: 'finished' })
  expect(local.requests).toEqual([])
  expect(readdirSync(folder)).toEqual(['Local clip [localvid_01].mkv'])
})

it('continues when a removed drive is connected again', async () => {
  const drive = [...'TUVWXYZRSQ'].map((letter) => `${letter}:`).find((d) => !existsSync(`${d}\\`))
  if (!drive) throw new Error('No free drive letter')
  const folder = makeFolder('removable')
  const connect = () => execFileSync('subst', [drive, folder])
  const remove = () => existsSync(`${drive}\\`) && execFileSync('subst', [drive, '/d'])
  connect()
  onTestFinished(() => void remove())
  const { backend, run } = await createBackend(`${drive}\\`)
  onRequest('opus.webm', remove)
  expect(await run()).toMatchObject(paused('folder'))
  expect(await backend['download:start'](best)).toMatchObject({ problem: 'folder-missing' })

  connect()
  local.requests.length = 0
  expect(await run()).toMatchObject({ type: 'finished' })
  expect(local.requests).not.toContain('vp9.webm')
  expect(readdirSync(folder)).toEqual(['Local clip [localvid_01].mkv'])
})
