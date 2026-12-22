import { existsSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, expect, it } from 'vitest'
import { Backend } from '../../src/main/backend/backend'
import { openDatabase } from '../../src/main/database/open-database'
import { SettingsStore } from '../../src/main/database/settings'
import type { DownloadEvent } from '../../src/shared/api'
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

function createBackend(name: string) {
  const saveFolder = join(root, name)
  mkdirSync(saveFolder)
  const events: DownloadEvent[] = []
  const backend = new Backend({
    programs: () => Promise.resolve(local.programs),
    settings: new SettingsStore(openDatabase(':memory:')),
    defaultSaveFolder: saveFolder,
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

it('reads a link, downloads it once at a time and reports the file', async () => {
  const { backend, events, ended } = createBackend('normal')
  const best = { videoId: 'localvid_01', quality: { kind: 'best' } } as const
  expect(await backend['download:start'](best)).toMatchObject({ problem: 'details-missing' })

  const reply = await backend['video:details']({ text: link })
  expect(reply).toMatchObject({
    status: 'ok',
    video: { id: 'localvid_01', durationSeconds: 3, qualities: [{ label: '180p' }] },
  })

  const started = await backend['download:start'](best)
  expect(started).toMatchObject({ ok: true })
  expect(await backend['download:start'](best)).toMatchObject({ problem: 'busy' })

  const event = await ended()
  const progress = events.flatMap((one) => (one.type === 'progress' ? [one.progress] : []))
  expect(new Set(progress.map(({ step }) => step))).toEqual(
    new Set(['video', 'audio', 'merging', 'checking']),
  )
  expect(event).toMatchObject({ type: 'finished', jobId: started.ok && started.jobId })
  expect(event.type === 'finished' && existsSync(event.file)).toBe(true)
})

it('answers only the newest link', async () => {
  const { backend } = createBackend('newest')
  const [first, second, third] = await Promise.all([
    backend['video:details']({ text: link }),
    backend['video:details']({ text: 'https://vimeo.com/1' }),
    backend['video:details']({ text: link }),
  ])
  expect(first).toEqual({ status: 'replaced' })
  expect(second.status).toBe('rejected')
  expect(third.status).toBe('ok')
})
