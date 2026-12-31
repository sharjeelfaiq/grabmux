import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Database } from 'better-sqlite3'
import type { Notice } from '@shared/backend/app/notices'
import { FailedStore } from '@shared/backend/database/failed'
import { PictureStore } from '@shared/backend/database/pictures'
import { SettingsStore } from '@shared/backend/database/settings'
import type { Programs } from '@shared/backend/engines/programs'
import { AfterRepair } from '@shared/backend/queue/after-repair'
import { DownloadQueue } from '@shared/backend/queue/download-queue'
import type { QueueOutcome, QueueRun } from '@shared/backend/queue/queue-parts'
import { QueueStore } from '@shared/backend/queue/queue-store'
import { QueuedDetails } from '@shared/backend/queue/queued-details'
import { FailedVideos } from '@shared/backend/saved/failed-videos'
import { FAILURES, type FailureKind } from '@shared/facts/problems/failures'
import { openDatabase } from '../../../src/main/database/open-database'

const OLD = '2026.12.12'
const NEW = '2026.12.27'
const NEWEST = '2026.12.30'
const DAY = 24 * 60 * 60 * 1000
const best = { kind: 'best' } as const
const failure = (kind: FailureKind, site?: 'youtube' | 'tiktok'): QueueOutcome => ({
  result: 'failed',
  failure: { kind, log: null, ...(site && { site }) },
})

let database: Database
/** The version of yt-dlp in use. */
let version: string
/** How each video ends. Everything else is saved. */
let plan: Record<string, QueueOutcome>
let isFree: boolean
let running: number
let mayStart: boolean
let phase: 'waiting' | undefined
/** The videos that were tried, with a sign-in or without. */
let tried: string[]
/** What is said about everything that the user has started. */
let ends: QueueRun[]
let notices: Notice[]
let settings: SettingsStore
let failed: FailedVideos
let store: FailedStore
let queue: DownloadQueue
let again: AfterRepair

/** As after opening the app. */
function open() {
  const programs = () => Promise.resolve({ ytDlp: { path: 'x', version } } as Programs)
  settings = new SettingsStore(database, 'videos')
  store = new FailedStore(database)
  const queued = new QueueStore(database)
  const pictures = new PictureStore(database, () => Promise.resolve(null))
  failed = new FailedVideos({ failed: store, logFolder: 'logs', pictures, settings, programs })
  const details = new QueuedDetails()
  queue = new DownloadQueue(queued, {
    run: async ({ videoId }) => {
      tried.push(details.byItself.has(videoId) ? `${videoId} as a guest` : videoId)
      await new Promise((done) => setTimeout(done, 1))
      const outcome = plan[videoId] ?? { result: 'saved' as const }
      if (outcome.result === 'saved') failed.saved(videoId)
      return outcome
    },
    onChange: () => undefined,
    onFailed: (item, reason) => failed.addQueued(item, reason),
    onEnd: (run) => {
      const own = again.ended(run)
      if (own) ends.push(own)
    },
    mayDownload: () => isFree,
  })
  const videos = {
    queue,
    details,
    schedule: { state: phase && { phase } } as never,
    state: () => queue.state(),
    saveAgain: (
      wanted: Parameters<DownloadQueue['saveAgain']>[1] & { videoId: string; title: string },
    ) => {
      queue.saveAgain({ id: wanted.videoId, title: wanted.title }, wanted)
      return true
    },
    get isRunning() {
      return queue.isRunning
    },
    get isWaiting() {
      return queue.isWaiting
    },
  }
  again = new AfterRepair(
    { settings, programs, queue: queued, failed: store, mayStartQueue: () => mayStart },
    failed,
    () => videos as never,
    { running: () => running, mayDownload: () => isFree },
    (notice) => notices.push(notice),
  )
}

beforeEach(() => {
  database = openDatabase(':memory:')
  version = OLD
  plan = {}
  isFree = true
  running = 0
  mayStart = true
  phase = undefined
  tried = []
  ends = []
  notices = []
  open()
  settings.set({ renewsItself: true })
})
afterEach(() => vi.useRealTimers())

/** The newest one is tried first, so the last of these. */
async function fail(ids: string[], kind: FailureKind = 'extraction') {
  for (const id of ids)
    failed.add({ id, title: `Title ${id}` }, { quality: best }, { kind, log: null })
  await vi.waitFor(() => expect(store.list().every(({ engine }) => engine)).toBe(true))
}
/** Looks until nothing more happens. */
async function look() {
  await again.look()
  let before = -1
  while (before !== tried.length || queue.isRunning) {
    before = tried.length
    await new Promise((done) => setTimeout(done, 15))
  }
}
const left = () => store.list().map(({ videoId }) => videoId)
const rows = () => queue.state().items.map(({ videoId, state }) => `${videoId} ${state}`)

describe('with a newer version', () => {
  it('saves what a change of the site has broken, one after the other, and says it once', async () => {
    await fail(['a', 'b'])
    await look()
    expect(tried).toEqual([])
    version = NEW
    await look()
    expect(tried).toEqual(['b as a guest', 'a as a guest'])
    expect(left()).toEqual([])
    expect(ends).toEqual([])
    expect(notices.map(({ title }) => title)).toEqual(['2 videos saved after all'])
  })

  it('names the only one', async () => {
    await fail(['a'])
    version = NEW
    await look()
    expect(notices).toMatchObject([
      { title: 'Saved after all: Title a', moment: 'A download or a recording was saved' },
    ])
  })

  it('tries only what a newer version can repair', async () => {
    const kinds = Object.keys(FAILURES) as FailureKind[]
    for (const kind of kinds) await fail([kind], kind)
    version = NEW
    await look()
    expect(tried).toEqual(['extraction as a guest'])
  })

  it('tries each one once, stays silent about it, and leaves no row in the queue', async () => {
    await fail(['a'])
    const [{ failedAt } = { failedAt: 0 }] = store.list()
    plan = { a: failure('extraction') }
    version = NEW
    await look()
    await look()
    open()
    await look()
    expect(tried).toEqual(['a as a guest'])
    expect(rows()).toEqual([])
    expect([...notices, ...ends]).toEqual([])
    expect(store.list()).toMatchObject([{ videoId: 'a', engine: NEW, failedAt }])
    plan = {}
    version = NEWEST
    await look()
    expect(tried).toHaveLength(2)
    expect(notices).toHaveLength(1)
  })

  it('does not try with the version before', async () => {
    version = NEW
    await fail(['a'])
    version = OLD
    await look()
    expect(tried).toEqual([])
  })

  it('counts what failed before the version was kept as not tried', async () => {
    await fail(['a'])
    database.prepare('UPDATE failed_downloads SET engine = NULL').run()
    await look()
    expect(tried).toHaveLength(1)
  })

  it('tries at most 20 with one version, also after a restart', async () => {
    const ids = Array.from({ length: 25 }, (_, index) => `v${index}`)
    await fail(ids)
    for (const id of ids) plan[id] = failure('extraction')
    version = NEW
    await look()
    open()
    await look()
    expect(tried).toHaveLength(20)
    expect(left()).toHaveLength(25)
    version = NEWEST
    await look()
    expect(tried).toHaveLength(40)
  })

  it('leaves out what is older than 30 days', async () => {
    await fail(['a'])
    version = NEW
    vi.useFakeTimers({ now: Date.now() + 31 * DAY, toFake: ['Date'] })
    await look()
    expect(tried).toEqual([])
  })
})

describe('a site that does not want it', () => {
  it.each(['bot-check', 'rate-limit'] as const)(
    'leaves the others of it alone after %s',
    async (kind) => {
      await fail(['tiktok:1', 'a', 'b', 'c'])
      plan = { c: failure(kind, 'youtube') }
      version = NEW
      await look()
      expect(tried).toEqual(['c as a guest', 'tiktok:1 as a guest'])
      expect(left()).toEqual(['c', 'b', 'a'])
      expect(rows()).toEqual(['tiktok:1 done'])
      expect(queue.state()).toMatchObject({ stop: null, blocked: [] })
      expect(ends).toEqual([])
      await look()
      expect(tried).toHaveLength(2)
    },
  )

  it('does not ask one that has asked for proof before', async () => {
    await fail(['a'])
    settings.botChecks = { youtube: { at: Date.now() } }
    version = NEW
    await look()
    expect(tried).toEqual([])
  })
})

describe('what the user wants comes first', () => {
  it.each([
    ['something is being read or saved', () => (running = 1)],
    ['the connection costs data', () => (isFree = false)],
    ['another app is in front on a phone', () => (mayStart = false)],
    ['the queue starts at another time', () => (phase = 'waiting')],
  ])('waits while %s', async (_, change) => {
    await fail(['a'])
    version = NEW
    change()
    open()
    await look()
    expect(tried).toEqual([])
    ;[running, isFree, mayStart, phase] = [0, true, true, undefined]
    open()
    await look()
    expect(tried).toHaveLength(1)
  })

  it('lets a new download go first, and says only of that one how it ended', async () => {
    await fail(['a', 'b'])
    version = NEW
    await again.look()
    queue.add({ id: 'mine', title: 'Mine' }, best)
    await look()
    expect(tried).toEqual(['b as a guest', 'mine', 'a as a guest'])
    expect(ends).toMatchObject([{ saved: 1, failed: 0 }])
    expect(notices).toMatchObject([{ title: '2 videos saved after all' }])
  })

  it('leaves alone what the user has not started', async () => {
    queue.add({ id: 'later', title: 'Later' }, best)
    await fail(['a'])
    version = NEW
    await look()
    expect(rows()).toEqual(['later waiting', 'a done'])
  })

  it('stops for good when the user pauses the queue', async () => {
    await fail(['a', 'b', 'c'])
    version = NEW
    await again.look()
    queue.end()
    await look()
    expect(tried).toEqual(['c as a guest'])
    await look()
    expect(tried).toHaveLength(1)
  })

  it('stops for good when the user cancels one', async () => {
    await fail(['a', 'b'])
    plan = { b: { result: 'cancelled' } }
    version = NEW
    await look()
    await look()
    expect(tried).toEqual(['b as a guest'])
    expect(left()).toEqual(['b', 'a'])
  })

  it('leaves a video alone that was removed or saved in the meantime', async () => {
    await fail(['a', 'b', 'c'])
    await failed.remove(store.list().find(({ videoId }) => videoId === 'a')!.id)
    failed.saved('b')
    version = NEW
    await look()
    expect(tried).toEqual(['c as a guest'])
  })

  it('puts one that still stands in the queue back as it was', async () => {
    plan = { a: failure('extraction') }
    queue.add({ id: 'a', title: 'Title a' }, best)
    queue.start()
    await vi.waitFor(() => expect(rows()).toEqual(['a failed']))
    await vi.waitFor(() => expect(store.list()[0]?.engine).toBe(OLD))
    plan = { a: failure('bot-check', 'youtube') }
    version = NEW
    await look()
    expect(rows()).toEqual(['a failed'])
    expect(queue.state().stop).toBeNull()
  })
})

describe('without the switch', () => {
  beforeEach(() => settings.set({ renewsItself: false }))

  it('asks, and saves them with the sign-in of the user after a yes', async () => {
    await fail(['a', 'b'])
    expect(await again.count()).toBe(0)
    version = NEW
    await look()
    expect(tried).toEqual([])
    expect(await again.count()).toBe(2)
    await again.answer(true)
    await look()
    expect(tried).toEqual(['b', 'a'])
    expect(await again.count()).toBe(0)
    expect(notices).toHaveLength(1)
    // The yes was only for these.
    await fail(['c'])
    version = NEWEST
    await look()
    expect(tried).toHaveLength(2)
    expect(await again.count()).toBe(1)
  })

  it('asks no more after a no, until there is another version', async () => {
    await fail(['a'])
    version = NEW
    await again.answer(false)
    open()
    expect(await again.count()).toBe(0)
    version = NEWEST
    expect(await again.count()).toBe(1)
  })
})
