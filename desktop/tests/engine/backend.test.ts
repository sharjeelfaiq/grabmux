import { mkdirSync, mkdtempSync, rmSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, expect, it } from 'vitest'
import { Backend } from '@shared/backend/backend'
import { openDatabase } from '../../src/main/database/open-database'
import { SettingsStore } from '@shared/backend/database/settings'
import type { DownloadEvent } from '../../../shared/src/api'
import { testOptions } from './backend-options'
import { serveLocalVideo, type LocalVideo } from './local-video'

const link = 'https://youtu.be/localvid_01'
let root: string
let local: LocalVideo

beforeAll(async () => {
  root = mkdtempSync(join(tmpdir(), 'grabmux-backend-'))
  local = await serveLocalVideo(join(root, 'server'))
})
afterAll(() => {
  local.server.close()
  rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })
})

function createBackend(name: string, picked: string | null = null) {
  const saveFolder = join(root, name)
  mkdirSync(saveFolder)
  const events: DownloadEvent[] = []
  const backend = new Backend({
    programs: () => Promise.resolve(local.programs),
    settings: new SettingsStore(openDatabase(':memory:'), saveFolder),
    ...testOptions,
    pickFolder: () => Promise.resolve(picked),
    logFolder: join(root, 'logs'),
    send: (event) => events.push(event),
  })
  const ended = async () => {
    const end = Date.now() + 40_000
    for (;;) {
      const last = events.at(-1)
      if (last && last.type !== 'progress') return last
      if (Date.now() > end) throw new Error('The download did not end')
      await new Promise((done) => setTimeout(done, 25))
    }
  }
  return { backend, events, ended, saveFolder }
}

it('offers a copied video link once, and only with the consent of the user', async () => {
  const copies = [
    'https://youtu.be/localvid_01?si=x',
    'my password',
    'https://youtu.be/localvid_01',
    'https://youtu.be/othervid_01',
  ]
  let reads = 0
  const settings = new SettingsStore(openDatabase(':memory:'), root)
  const backend = new Backend({
    programs: () => Promise.resolve(local.programs),
    settings,
    ...testOptions,
    readNewCopy: () => Promise.resolve(copies[reads++] ?? null),
    logFolder: join(root, 'logs'),
    send: () => undefined,
  })
  const take = () => backend['clipboard:take-link']()
  expect(await take()).toBeNull()
  settings.set({ noticeRead: true, copiedLinks: 'off' })
  expect(await take()).toBeNull()
  expect(reads).toBe(0)

  settings.set({ copiedLinks: 'fill' })
  expect(await take()).toBe('https://www.youtube.com/watch?v=localvid_01')
  await backend['video:details']({ text: link })
  expect(await take()).toBeNull()
  // The page has just shown this one.
  expect(await take()).toBeNull()
  expect(await take()).toBe('https://www.youtube.com/watch?v=othervid_01')
  expect(await take()).toBeNull()
})

it('reads a link, downloads it once at a time and reports the file', async () => {
  const { backend, events, ended } = createBackend('normal')
  const best = { videoId: 'localvid_01', quality: { kind: 'best' } } as const
  expect(await backend['download:start'](best)).toMatchObject({ problem: 'details-missing' })

  const reply = await backend['video:details']({ text: link })
  expect(reply).toMatchObject({
    status: 'ok',
    video: {
      id: 'localvid_01',
      durationSeconds: 3,
      qualities: [{ label: '180p' }],
      compatible: { label: '180p' },
    },
  })

  const started = await backend['download:start'](best)
  // The local clip has no sizes in its details.
  expect(started).toMatchObject({ ok: true, warnings: [expect.stringContaining('unknown')] })
  expect(await backend['download:start'](best)).toMatchObject({ problem: 'busy' })

  const event = await ended()
  const progress = events.flatMap((one) => (one.type === 'progress' ? [one.progress] : []))
  expect(new Set(progress.map(({ step }) => step))).toEqual(
    new Set(['video', 'audio', 'merging', 'checking']),
  )
  expect(event).toMatchObject({ type: 'finished', jobId: started.ok && started.jobId })
  if (event.type !== 'finished') throw new Error('The download did not finish')
  expect(event.bytes).toBe(statSync(event.file).size)

  const { jobId } = event
  expect(await backend['download:open']({ jobId, action: 'open' })).toBeNull()
  rmSync(event.file)
  expect(await backend['download:open']({ jobId, action: 'show' })).toContain('deleted')
  expect(await backend['download:open']({ jobId: 'other', action: 'open' })).toContain('deleted')
})

it('answers only the newest link', async () => {
  const { backend } = createBackend('newest')
  const [first, second, third] = await Promise.all([
    backend['video:details']({ text: link }),
    backend['video:details']({ text: 'https://example.org/1' }),
    backend['video:details']({ text: link }),
  ])
  expect(first).toEqual({ status: 'replaced' })
  expect(second.status).toBe('rejected')
  expect(third.status).toBe('ok')
})

it('starts only one of two downloads asked for together', async () => {
  const { backend, ended } = createBackend('together')
  await backend['video:details']({ text: link })
  const best = { videoId: 'localvid_01', quality: { kind: 'best' } } as const
  const replies = await Promise.all([
    backend['download:start'](best),
    backend['download:start'](best),
  ])
  expect(replies.map(({ ok }) => ok)).toEqual([true, false])
  expect(await ended()).toMatchObject({ type: 'finished' })
})

it('remembers a chosen folder and refuses to start when it is gone', async () => {
  const picked = join(root, 'picked')
  mkdirSync(picked)
  const { backend } = createBackend('choose', picked)
  expect(await backend['folder:choose']()).toMatchObject({ saveFolder: picked })
  expect(await backend['settings:get']()).toMatchObject({ saveFolder: picked })
  await backend['video:details']({ text: link })
  rmSync(picked, { recursive: true })
  expect(
    await backend['download:start']({ videoId: 'localvid_01', quality: { kind: 'best' } }),
  ).toMatchObject({ ok: false, problem: 'folder-missing' })
})

it('keeps the folder when the picker is closed', async () => {
  const { backend, saveFolder } = createBackend('closed')
  expect(await backend['folder:choose']()).toMatchObject({ saveFolder })
})

it('names the log of a failure, which can be opened and copied', async () => {
  const copied: string[] = []
  const opened: string[] = []
  const broken = await serveLocalVideo(
    join(root, 'live server'),
    (info) => (info.live_status = 'is_live'),
  )
  const backend = new Backend({
    ...testOptions,
    programs: () => Promise.resolve(broken.programs),
    settings: new SettingsStore(openDatabase(':memory:'), root),
    openFile: (file) => Promise.resolve(opened.push(file)).then(() => ''),
    writeClipboard: (text) => Promise.resolve(copied.push(text)).then(() => undefined),
    logFolder: join(root, 'failure logs'),
    send: () => undefined,
  })
  try {
    const reply = await backend['video:details']({ text: link })
    if (reply.status !== 'failed') throw new Error('A live stream should be refused')
    expect(reply.failure.kind).toBe('live')
    const log = reply.failure.log!
    expect(await backend['log:show']({ log, action: 'open' })).toBeNull()
    expect(await backend['log:show']({ log, action: 'copy' })).toBeNull()
    expect(opened).toEqual([join(root, 'failure logs', log)])
    expect(copied[0]).toContain('--ignore-config')
    expect(copied[0]).toMatch(/^Download engine: yt-dlp \S+ \(stable\)/)
    expect(await backend['log:show']({ log: '../x.log', action: 'open' })).toContain('moved')
  } finally {
    broken.server.close()
  }
})

it('reports progress at least once a second, also when nothing arrives', async () => {
  const { backend, events } = createBackend('steady')
  await backend['video:details']({ text: link })
  local.stalls = true
  try {
    const started = await backend['download:start']({
      videoId: 'localvid_01',
      quality: { kind: 'best' },
    })
    if (!started.ok) throw new Error(started.message)
    await new Promise((done) => setTimeout(done, 3000))
    expect(events.filter(({ type }) => type === 'progress').length).toBeGreaterThanOrEqual(3)
    await backend['download:cancel']({ jobId: started.jobId, keepPartialFiles: false })
  } finally {
    local.stalls = false
  }
})
