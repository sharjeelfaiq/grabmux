import { mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, expect, it, onTestFinished } from 'vitest'
import { Backend } from '../../src/main/backend/backend'
import { openDatabase } from '../../src/main/database/open-database'
import { SettingsStore } from '../../src/main/database/settings'
import type { Programs } from '../../src/main/engines/store'
import { QueueStore } from '../../src/main/queue/queue-store'
import errors from '../samples/errors.json' with { type: 'json' }
import { fakeEngine, sampleText } from '../window/fake-engine'
import { testOptions } from './backend-options'

const best = { kind: 'best' } as const
let root: string
let programs: Programs
beforeAll(() => {
  root = mkdtempSync(join(tmpdir(), 'grabmux-awake-'))
  const isPrivate = errors.find(({ kind }) => kind === 'private')!.output
  const engine = fakeEngine(join(root, 'engine'), {
    refused_001: { download: { error: isPrivate } },
    blocked_001: { download: { error: sampleText('bot-check.txt') } },
    hangs_00001: { download: 'hang' },
    slow_000001: { readDelayMs: 20_000 },
  })
  programs = JSON.parse(engine) as Programs
})
afterAll(() => rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }))

function createBackend(name: string) {
  const saveFolder = join(root, name)
  mkdirSync(saveFolder)
  const database = openDatabase(':memory:')
  const queue = new QueueStore(database)
  /** Every change, starting with a PC that may go to sleep. */
  const changes: boolean[] = []
  const updates = { lookForFix: () => Promise.resolve('none' as const) }
  const backend = new Backend({
    ...testOptions,
    updates: updates as unknown as (typeof testOptions)['updates'],
    programs: () => Promise.resolve(programs),
    settings: new SettingsStore(database, saveFolder),
    queue,
    logFolder: join(saveFolder, 'logs'),
    send: () => undefined,
    keepAwake: (hasWork) => {
      if (hasWork !== (changes.at(-1) ?? false)) changes.push(hasWork)
    },
  })
  onTestFinished(() => backend.stopEverything())
  const start = async (id: string) => {
    await backend['video:details']({ text: `https://youtu.be/${id}` })
    // Reading details is short, and nothing is lost when it is interrupted.
    expect(changes).toEqual([])
    const reply = await backend['download:start']({ videoId: id, quality: best })
    if (!reply.ok) throw new Error(reply.message)
    expect(changes).toEqual([true])
    return reply.jobId
  }
  const startQueue = async (...ids: string[]) => {
    for (const id of ids) queue.add({ id, title: id }, best)
    await backend['queue:start']()
    expect(changes).toEqual([true])
  }
  const items = async () => (await backend['queue:get']()).items
  const ended = () => expect.poll(() => backend.isDownloading, { timeout: 40_000 }).toBe(false)
  return { backend, changes, start, startQueue, items, ended }
}

it.each([
  ['is saved', 'works_00001'],
  ['fails', 'refused_001'],
])('keeps the PC awake until a download %s', async (_end, id) => {
  const { changes, start, ended } = createBackend(id)
  await start(id)
  await ended()
  expect(changes).toEqual([true, false])
})

it.each([true, false])('ends with a cancelled download (files kept: %s)', async (keep) => {
  const { backend, changes, start } = createBackend(`cancelled ${keep}`)
  const jobId = await start('hangs_00001')
  await backend['download:cancel']({ jobId, keepPartialFiles: keep })
  expect(changes).toEqual([true, false])
})

it('does not let go between two videos of the queue, also after a failure', async () => {
  const { changes, startQueue, items, ended } = createBackend('queue')
  await startQueue('works_00001', 'refused_001', 'works_00002')
  await ended()
  expect((await items()).map(({ state }) => state)).toEqual(['done', 'failed', 'done'])
  expect(changes).toEqual([true, false])
})

it('ends when the queue stops with videos still waiting', async () => {
  const { changes, startQueue, items, ended } = createBackend('stopped')
  await startQueue('blocked_001', 'works_00001')
  await ended()
  expect((await items()).map(({ state }) => state)).toEqual(['waiting', 'waiting'])
  expect(changes).toEqual([true, false])
})

it('ends when the only video of the queue is cancelled while it is read', async () => {
  const { backend, changes, startQueue, items, ended } = createBackend('cancelled in queue')
  await startQueue('slow_000001')
  const [item] = await items()
  await backend['queue:cancel']({ id: item!.id, keepPartialFiles: false })
  await ended()
  expect(changes).toEqual([true, false])
})

it('stays awake when a single download ends and the queue goes on', async () => {
  const { backend, changes, start, startQueue, items } = createBackend('both')
  const jobId = await start('hangs_00001')
  await startQueue('slow_000001')
  await backend['download:cancel']({ jobId, keepPartialFiles: false })
  expect((await items())[0]).toMatchObject({ state: 'running' })
  expect(changes).toEqual([true])
})

it('ends when Grabmux closes during the queue', async () => {
  const { backend, changes, startQueue, items } = createBackend('closes')
  await startQueue('hangs_00001')
  await expect.poll(async () => (await items())[0]!.jobId).not.toBeNull()
  await backend.stopEverything()
  expect(changes).toEqual([true, false])
})

it('does nothing for an empty queue', async () => {
  const { backend, changes, ended } = createBackend('empty')
  await backend['queue:start']()
  await ended()
  expect(changes).toEqual([])
})
