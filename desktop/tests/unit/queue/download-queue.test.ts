import { describe, expect, it } from 'vitest'
import { openDatabase } from '../../../src/main/database/open-database'
import { DownloadQueue } from '@shared/backend/queue/download-queue'
import type { QueueOutcome, QueueRun } from '@shared/backend/queue/queue-parts'
import { QueueStore, type SavedQueueItem } from '@shared/backend/queue/queue-store'
import type { QueueState } from '../../../../shared/src/api'
import { failureMessage, type FailureKind } from '../../../../shared/src/facts/problems/failures'

const best = { kind: 'best' } as const
const failed = (kind: FailureKind): QueueOutcome => ({
  result: 'failed',
  failure: { kind, log: null },
})

/** A queue whose downloads end as planned, by video. Everything else is saved. */
function createQueue(
  plan: Record<string, QueueOutcome> = {},
  database = openDatabase(':memory:'),
  pauseMs = 0,
) {
  const started: string[] = []
  const reports: QueueState[] = []
  const ends: QueueRun[] = []
  let current = 0
  let most = 0
  const run = async (item: SavedQueueItem, onJob: (jobId: string) => void) => {
    started.push(item.videoId)
    most = Math.max(most, ++current)
    onJob(`job-${item.videoId}`)
    await new Promise((done) => setTimeout(done, 1))
    current--
    return plan[item.videoId] ?? { result: 'saved' as const }
  }
  const queue = new DownloadQueue(new QueueStore(database), {
    run,
    pauseMs,
    onChange: (state) => reports.push(state),
    onEnd: (run) => ends.push(run),
  })
  const add = (...ids: string[]) =>
    ids.forEach((id) => queue.add({ id, title: `Title ${id}` }, best))
  const finish = async () => {
    queue.start()
    await expect.poll(() => queue.isRunning).toBe(false)
  }
  const states = () => queue.state().items.map(({ videoId, state }) => `${videoId} ${state}`)
  return { queue, database, started, reports, ends, add, finish, states, most: () => most }
}

describe('a pause at a chosen time', () => {
  it('starts nothing more until the user goes on, and says that it was paused', async () => {
    const { ends, queue, add, started, finish, states } = createQueue()
    add('a', 'b')
    queue.start()
    queue.end()
    await expect.poll(() => queue.isRunning).toBe(false)
    expect(states()).toEqual(['a done', 'b waiting'])
    expect(ends).toEqual([{ saved: 1, failed: 0, stop: null, isPaused: true }])
    await finish()
    expect(started).toEqual(['a', 'b'])
    expect(ends[1]).toMatchObject({ isPaused: false })
  })
})

describe('order', () => {
  it('downloads in the order of adding, one at a time, after the user starts it', async () => {
    const { queue, add, started, finish, states, most } = createQueue()
    add('a', 'b', 'c')
    await new Promise((done) => setTimeout(done, 20))
    expect(started).toEqual([])
    queue.start()
    await finish()
    expect(started).toEqual(['a', 'b', 'c'])
    expect(most()).toBe(1)
    expect(states()).toEqual(['a done', 'b done', 'c done'])
  })

  it('also downloads what is added while it runs', async () => {
    const { queue, add, started, finish } = createQueue()
    add('a')
    queue.start()
    add('b')
    await finish()
    expect(started).toEqual(['a', 'b'])
  })

  it('reports every change, with the name of the running download', async () => {
    const { add, reports, finish } = createQueue()
    add('a')
    await finish()
    expect(
      reports.map(({ items, isRunning }) => [items[0]?.state, items[0]?.jobId, isRunning]),
    ).toEqual([
      ['waiting', null, false],
      ['running', null, true],
      ['running', 'job-a', true],
      ['done', 'job-a', true],
      ['done', 'job-a', false],
    ])
  })
})

describe('failure', () => {
  it.each<FailureKind>(['private', 'removed', 'region', 'extraction', 'merge', 'unknown'])(
    'goes on after "%s"',
    async (kind) => {
      const { queue, add, finish, states } = createQueue({ b: failed(kind) })
      add('a', 'b', 'c')
      await finish()
      expect(states()).toEqual(['a done', 'b failed', 'c done'])
      expect(queue.state()).toMatchObject({ stop: null, items: [{}, { failure: kind }, {}] })
    },
  )

  it('goes on after an error that nobody expected', async () => {
    const database = openDatabase(':memory:')
    const run = (item: SavedQueueItem) =>
      item.videoId === 'a'
        ? Promise.reject(new Error('x'))
        : Promise.resolve({ result: 'saved' as const })
    const queue = new DownloadQueue(new QueueStore(database), { run, onChange: () => undefined })
    queue.add({ id: 'a', title: 'A' }, best)
    queue.add({ id: 'b', title: 'B' }, best)
    queue.start()
    await expect.poll(() => queue.isRunning).toBe(false)
    expect(queue.state().items.map(({ state }) => state)).toEqual(['failed', 'done'])
  })

  it('leaves out a download that the user cancelled, and goes on', async () => {
    const { add, finish, states } = createQueue({ a: { result: 'cancelled' } })
    add('a', 'b')
    await finish()
    expect(states()).toEqual(['b done'])
  })
})

describe('bot check', () => {
  // The others would fail for every video too, so nothing is gained by going on.
  it.each<FailureKind>(['bot-check', 'rate-limit', 'network', 'disk-full', 'folder', 'engine'])(
    'stops the whole queue at "%s", and goes on only when the user starts it',
    async (kind) => {
      const plan: Record<string, QueueOutcome> = { b: failed(kind) }
      const { queue, add, started, finish, states } = createQueue(plan)
      add('a', 'b', 'c')
      await finish()
      expect(started).toEqual(['a', 'b'])
      expect(states()).toEqual(['a done', 'b waiting', 'c waiting'])
      expect(queue.state().stop).toMatchObject({
        failure: { kind },
        message: failureMessage({ kind, log: null }),
      })

      delete plan['b']
      await finish()
      expect(started).toEqual(['a', 'b', 'b', 'c'])
      expect(queue.state().stop).toBeNull()
    },
  )
})

describe('several sites', () => {
  it.each<FailureKind>(['bot-check', 'rate-limit'])(
    'keeps only the videos of the site waiting that answered with "%s"',
    async (kind) => {
      const plan: Record<string, QueueOutcome> = { 'tiktok:1': failed(kind) }
      const { queue, add, started, reports, finish, states } = createQueue(plan)
      add('tiktok:1', 'a', 'tiktok:2', 'instagram:1', 'b')
      await finish()
      expect(started).toEqual(['tiktok:1', 'a', 'instagram:1', 'b'])
      expect(states()).toEqual([
        'tiktok:1 waiting',
        'a done',
        'tiktok:2 waiting',
        'instagram:1 done',
        'b done',
      ])
      const blocked = [{ site: 'tiktok', failure: { kind } }]
      expect(reports.find(({ blocked }) => blocked.length > 0)).toMatchObject({
        isRunning: true,
        stop: null,
        blocked,
      })
      expect(queue.state()).toMatchObject({ stop: { failure: { kind } }, blocked })

      // Only the user tries it again.
      delete plan['tiktok:1']
      await finish()
      expect(started.slice(4)).toEqual(['tiktok:1', 'tiktok:2'])
      expect(queue.state()).toMatchObject({ stop: null, blocked: [] })
    },
  )

  it('goes on with none when the connection is lost, and forgets a block after a restart', async () => {
    const first = createQueue({ 'tiktok:1': failed('rate-limit'), a: failed('network') })
    first.add('tiktok:1', 'a', 'facebook:1')
    await first.finish()
    expect(first.started).toEqual(['tiktok:1', 'a'])
    expect(first.queue.state().stop?.failure.kind).toBe('network')

    const second = createQueue({}, first.database)
    expect(second.queue.state()).toMatchObject({ isRunning: false, stop: null, blocked: [] })
    await second.finish()
    expect(second.started).toEqual(['tiktok:1', 'a', 'facebook:1'])
  })

  it('ends as usual when the user removed the videos of the blocked site', async () => {
    const store = new QueueStore(openDatabase(':memory:'))
    const queue: DownloadQueue = new DownloadQueue(store, {
      run: (item) => {
        if (item.videoId !== 'a') return Promise.resolve(failed('bot-check'))
        queue.remove([blocked])
        return Promise.resolve({ result: 'saved' })
      },
      onChange: () => undefined,
    })
    const blocked = queue.add({ id: 'tiktok:1', title: 'T' }, best)
    queue.add({ id: 'a', title: 'A' }, best)
    queue.start()
    await expect.poll(() => queue.isRunning).toBe(false)
    expect(queue.state()).toMatchObject({ stop: null, items: [{ state: 'done' }] })
  })

  it('waits between two videos of one site, but not for another site', async () => {
    const { queue, add, started } = createQueue({}, undefined, 60_000)
    add('a', 'tiktok:1', 'b')
    queue.start()
    await expect.poll(() => started).toEqual(['a', 'tiktok:1'])
    await new Promise((done) => setTimeout(done, 30))
    expect(started).toEqual(['a', 'tiktok:1'])
    expect(queue.isRunning).toBe(true)
    queue.close()
    await expect.poll(() => queue.isRunning).toBe(false)
    expect(started).toEqual(['a', 'tiktok:1'])
  })
})

describe('restart', () => {
  it('keeps what is left, and waits for the user to start it', async () => {
    const first = createQueue({ b: failed('private') })
    first.add('a', 'b')
    await first.finish()
    first.add('c', 'd')
    // Closed in the middle of c.
    first.queue.start()
    await expect.poll(() => first.started).toContain('c')
    first.queue.close()
    await new Promise((done) => setTimeout(done, 20))
    expect(first.started).not.toContain('d')

    const second = createQueue({}, first.database)
    expect(second.states()).toEqual(['b failed', 'c waiting', 'd waiting'])
    expect(second.queue.state()).toMatchObject({
      isRunning: false,
      stop: null,
      items: [{ failure: 'private', title: 'Title b', quality: best, jobId: null }, {}, {}],
    })
    await new Promise((done) => setTimeout(done, 20))
    expect(second.started).toEqual([])
    await second.finish()
    expect(second.started).toEqual(['c', 'd'])
  })
})

describe('changes', () => {
  it('moves waiting downloads, and no others', async () => {
    const { queue, add, states, finish, started } = createQueue({ a: failed('private') })
    add('a')
    await finish()
    add('b', 'c', 'd')
    const id = (video: string) => queue.state().items.find(({ videoId }) => videoId === video)!.id
    queue.move({ what: { id: id('d') }, to: 'up' })
    queue.move({ what: { id: id('b') }, to: 'down' })
    expect(states()).toEqual(['a failed', 'd waiting', 'b waiting', 'c waiting'])
    // Already first or last, not waiting, or unknown.
    queue.move({ what: { id: id('d') }, to: 'up' })
    queue.move({ what: { id: id('c') }, to: 'down' })
    queue.move({ what: { id: id('a') }, to: 'down' })
    queue.move({ what: { id: 999 }, to: 'up' })
    expect(states()).toEqual(['a failed', 'd waiting', 'b waiting', 'c waiting'])
    await finish()
    expect(started).toEqual(['a', 'd', 'b', 'c'])
  })

  it('removes everything except the running download', async () => {
    const { queue, add, states, finish } = createQueue()
    add('a', 'b', 'c')
    const [a, b] = queue.state().items
    queue.start()
    await expect.poll(() => states()[0]).toBe('a running')
    expect(queue.remove([a!.id])).toEqual([])
    expect(queue.remove([b!.id])).toEqual([b!.id])
    await finish()
    expect(states()).toEqual(['a done', 'c done'])
    expect(queue.remove([a!.id])).toEqual([a!.id])
    expect(states()).toEqual(['c done'])
  })
})

describe('having it back', () => {
  const idOf = (queue: DownloadQueue, video: string) =>
    queue.state().items.find(({ videoId }) => videoId === video)!.id

  it('puts removed downloads back in their places', () => {
    const { queue, add, states } = createQueue()
    add('a', 'b', 'c')
    queue.remove([idOf(queue, 'b')])
    queue.remove([idOf(queue, 'c')])
    add('d')
    queue.restore()
    expect(states()).toEqual(['a waiting', 'b waiting', 'c waiting', 'd waiting'])
    // The places still differ, so that they can be changed.
    queue.move({ what: { id: idOf(queue, 'd') }, to: 'up' })
    expect(states()).toEqual(['a waiting', 'b waiting', 'd waiting', 'c waiting'])
  })

  it('does so once, not after it was forgotten, and not after a restart', () => {
    const { queue, add, states, database } = createQueue()
    add('a', 'b')
    queue.remove([idOf(queue, 'a')])
    queue.forgetRemoved()
    queue.restore()
    expect(states()).toEqual(['b waiting'])
    queue.remove([idOf(queue, 'b')])
    const next = createQueue({}, database)
    next.queue.restore()
    expect(next.states()).toEqual([])
    queue.restore()
    queue.restore()
    expect(states()).toEqual(['b waiting'])
  })

  it('goes on with a cancelled download whose files were kept, and with no other', async () => {
    const plan: Record<string, QueueOutcome> = {
      a: { result: 'cancelled', keptFiles: true },
      b: { result: 'cancelled' },
    }
    const { queue, add, states, finish, started } = createQueue(plan)
    add('a', 'b')
    await finish()
    expect(states()).toEqual([])
    delete plan['a']
    queue.restore()
    await expect.poll(states).toEqual(['a done'])
    expect(started).toEqual(['a', 'b', 'a'])
  })
})

describe('another choice', () => {
  const audio = { quality: { kind: 'audio' } } as const

  it('is saved for those that wait or failed, in the same place', async () => {
    const { queue, add, finish, database } = createQueue({ a: failed('unknown') })
    add('a')
    await finish()
    add('b', 'c')
    const [a, , c] = queue.state().items
    const subtitles = { languages: ['en'], embed: true }
    expect(queue.change([a!.id, c!.id, 999], () => ({ ...audio, subtitles }))).toBe(2)
    const expected = [
      { videoId: 'a', state: 'failed', quality: audio.quality, subtitles },
      { videoId: 'b', quality: best },
      { videoId: 'c', state: 'waiting', quality: audio.quality, subtitles },
    ]
    expect(queue.state().items).toMatchObject(expected)
    expect(createQueue({}, database).queue.state().items).toMatchObject(expected)
  })

  it('is refused while the video is being saved', async () => {
    const { queue, add, states } = createQueue()
    add('a')
    queue.start()
    await expect.poll(() => states()[0]).toBe('a running')
    expect(queue.change([queue.state().items[0]!.id], () => audio)).toBe(0)
    expect(queue.state().items[0]!.quality).toEqual(best)
  })
})

describe('trying again', () => {
  const ids = (queue: DownloadQueue) =>
    Object.fromEntries(queue.state().items.map(({ videoId, id }) => [videoId, id]))

  it('starts a failed video again with the same choices, and forgets the old log', async () => {
    const plan: Record<string, QueueOutcome> = {
      a: { result: 'failed', failure: { kind: 'unknown', log: 'a.log' } },
    }
    const { queue, started, finish, states } = createQueue(plan)
    const quality = { kind: 'resolution', resolution: 720, container: 'mkv' } as const
    const subtitles = { languages: ['en'], embed: true }
    queue.add({ id: 'a', title: 'A' }, quality, subtitles)
    await finish()
    expect(queue.state().items[0]).toMatchObject({ state: 'failed', log: 'a.log' })

    delete plan['a']
    queue.retry(ids(queue)['a']!)
    await expect.poll(states).toEqual(['a done'])
    expect(started).toEqual(['a', 'a'])
    expect(queue.state().items[0]).toMatchObject({ quality, subtitles, log: null, failure: null })
  })

  it('waits for the user when other videos are waiting', async () => {
    const { queue, add, started, finish, states } = createQueue({ a: failed('unknown') })
    add('a')
    await finish()
    add('b')
    queue.retry(ids(queue)['a']!)
    await new Promise((done) => setTimeout(done, 20))
    expect(queue.isRunning).toBe(false)
    expect(started).toEqual(['a'])
    expect(states()).toEqual(['a waiting', 'b waiting'])
  })

  it('does nothing when the video itself is the reason, or when it has not failed', async () => {
    const { queue, add, finish, states } = createQueue({ a: failed('private') })
    add('a', 'b')
    await finish()
    queue.retry(ids(queue)['a']!)
    queue.retry(ids(queue)['b']!)
    queue.retry(999)
    expect(states()).toEqual(['a failed', 'b done'])
    expect(queue.isRunning).toBe(false)
  })
})

describe('one video that is saved without waiting', () => {
  it('starts, and leaves alone what the user has not started', async () => {
    const { queue, add, started, states } = createQueue()
    add('a', 'b')
    const id = queue.add({ id: 'now', title: 'now' }, best)
    queue.startOnly(id)
    expect(queue.state().items.map(({ isStarted }) => isStarted)).toEqual([false, false, false])
    await expect.poll(() => queue.isRunning).toBe(false)
    expect(started).toEqual(['now'])
    expect(states()).toEqual(['a waiting', 'b waiting', 'now done'])
  })

  it('takes its turn when others are being saved', async () => {
    const { queue, add, started } = createQueue()
    add('a')
    queue.start()
    add('b')
    queue.startOnly(queue.add({ id: 'now', title: 'now' }, best))
    expect(queue.state().items.map(({ isStarted }) => isStarted)).toEqual([false, true, true])
    await expect.poll(() => queue.isRunning).toBe(false)
    expect(started).toEqual(['a', 'b', 'now'])
  })

  it('goes on with what was added meanwhile, and with everything after Start queue', async () => {
    const { queue, add, started, states } = createQueue()
    add('a')
    queue.startOnly(queue.add({ id: 'now', title: 'now' }, best))
    add('later')
    expect(queue.state().items.map(({ isStarted }) => isStarted)).toEqual([false, false, true])
    queue.start()
    expect(queue.state().items.map(({ isStarted }) => isStarted)).toEqual([true, false, true])
    await expect.poll(() => queue.isRunning).toBe(false)
    expect(started).toEqual(['now', 'a', 'later'])
    expect(states()).toEqual(['a done', 'now done', 'later done'])
  })
})
