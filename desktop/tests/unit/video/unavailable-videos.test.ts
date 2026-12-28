import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { Backend } from '@shared/backend/backend'
import { openDatabase } from '../../../src/main/database/open-database'
import { SettingsStore } from '@shared/backend/database/settings'
import type { EngineUpdates } from '@shared/backend/engines/updates'
import type { DownloadEvent } from '../../../../shared/src/api'
import { FAILURES, type FailureKind } from '../../../../shared/src/facts/problems/failures'
import { testOptions } from '../../engine/backend-options'
import { sample } from '../samples'

const errors = JSON.parse(sample('errors.json')) as { kind: FailureKind; output: string }[]
const errorFor = (kind: FailureKind) => errors.find((error) => error.kind === kind)!.output

let root: string
beforeAll(() => (root = mkdtempSync(join(tmpdir(), 'grabmux-unavailable-'))))
afterAll(() => rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }))

/** A stand-in for yt-dlp that runs the given script and counts its runs. */
function createBackend(name: string, script: string, updates = testOptions.updates) {
  const dir = join(root, name)
  const saveFolder = join(dir, 'videos')
  mkdirSync(saveFolder, { recursive: true })
  const file = join(dir, 'fake.mjs')
  const runs = join(dir, 'runs.txt')
  writeFileSync(runs, '')
  writeFileSync(
    file,
    `import { appendFileSync, writeFileSync } from 'node:fs'
     appendFileSync(${JSON.stringify(runs)}, 'x')
     const isReading = process.argv.includes('--dump-single-json')
     const fail = (text) => { console.error(text); process.exitCode = 1 }
     ${script}`,
  )
  const program = { path: process.execPath, version: '1' }
  const events: DownloadEvent[] = []
  const backend = new Backend({
    ...testOptions,
    updates,
    programs: () =>
      Promise.resolve({
        ytDlp: { ...program, leadingArgs: [file] },
        js: program,
        ffmpeg: program,
        ffprobe: program,
      }),
    settings: new SettingsStore(openDatabase(':memory:'), saveFolder),
    logFolder: join(dir, 'logs'),
    send: (event) => events.push(event),
  })
  return { backend, events, saveFolder, runCount: () => readFileSync(runs, 'utf8').length }
}

const read = (backend: Backend, id: string) =>
  backend['video:details']({ text: `https://youtu.be/${id}` })

describe.concurrent('videos that cannot be downloaded', () => {
  it.each<FailureKind>([
    'private',
    'removed',
    'unavailable',
    'members-only',
    'purchase',
    'region',
    'live',
    'drm',
    'age-check',
  ])('explains %s after one attempt and leaves no files', async (kind) => {
    const output = JSON.stringify(errorFor(kind))
    const { backend, saveFolder, runCount } = createBackend(`read-${kind}`, `fail(${output})`)
    expect(await read(backend, 'samplehd_01')).toMatchObject({
      status: 'failed',
      failure: { kind },
    })
    expect(FAILURES[kind].next).toBe('another-link')
    expect(runCount()).toBe(1)
    expect(readdirSync(saveFolder)).toEqual([])
  })

  it.each(['available', 'none'] as const)(
    'looks for an engine update when YouTube cannot be read: %s',
    async (engineUpdate) => {
      const updates = { lookForFix: () => Promise.resolve(engineUpdate) } as EngineUpdates
      const { backend, runCount } = createBackend(
        `extraction-${engineUpdate}`,
        `fail(${JSON.stringify(errorFor('extraction'))})`,
        updates,
      )
      expect(await read(backend, 'samplehd_01')).toMatchObject({
        failure: { kind: 'extraction', engineUpdate },
      })
      // The only retry is the one that the user starts after an update.
      expect(runCount()).toBe(1)
    },
  )

  it('stops at the bot check after one attempt and one look for an update', async () => {
    let looks = 0
    const lookForFix = () => {
      looks++
      return Promise.resolve('available')
    }
    const { backend, saveFolder, runCount } = createBackend(
      'bot-check',
      `fail(${JSON.stringify(sample('bot-check.txt'))})`,
      { lookForFix } as unknown as EngineUpdates,
    )
    expect(await read(backend, 'samplehd_01')).toMatchObject({
      failure: { kind: 'bot-check', engineUpdate: 'available' },
    })
    // Long enough for a retry, if there were one.
    await new Promise((done) => setTimeout(done, 500))
    expect([runCount(), looks]).toEqual([1, 1])
    expect(readdirSync(saveFolder)).toEqual([])
  })

  it('does not save the trailer in place of a paid film', async () => {
    const { backend } = createBackend(
      'trailer',
      `console.log(${JSON.stringify(sample('4k.json'))})`,
    )
    expect(await read(backend, 'paidfilm_01')).toMatchObject({ failure: { kind: 'purchase' } })
  })

  it('removes unfinished files when a video becomes private during a download', async ({
    expect,
  }) => {
    const { backend, events, saveFolder, runCount } = createBackend(
      'during',
      `if (isReading) console.log(${JSON.stringify(sample('4k.json'))})
       else {
         writeFileSync('video.f401.mp4.part', 'unfinished')
         fail(${JSON.stringify(errorFor('private'))})
       }`,
    )
    expect(await read(backend, 'sample4k_01')).toMatchObject({ status: 'ok' })
    const started = await backend['download:start']({
      videoId: 'sample4k_01',
      quality: { kind: 'best' },
    })
    expect(started).toMatchObject({ ok: true })
    await expect
      .poll(() => events.at(-1), { timeout: 5000 })
      .toMatchObject({ type: 'failed', failure: { kind: 'private' } })
    expect(readdirSync(saveFolder)).toEqual([])
    expect(runCount()).toBe(2)
  })
})
