import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ConnectionGuard, type Connection } from '@shared/backend/internet/connection'
import type { OwnConnection } from '@shared/backend/internet/own-connection'
import { DownloadQueue } from '@shared/backend/queue/download-queue'
import { QueueStore, type SavedQueueItem } from '@shared/backend/queue/queue-store'
import { StayAwake } from '@shared/backend/app/stay-awake'
import { openDatabase } from '../../../src/main/database/open-database'
import { SettingsStore } from '../../../../shared/src/backend/database/settings'

const best = { kind: 'best' } as const
/** Whether a site answers now. */
const isThere = vi.fn(() => Promise.resolve(false))
const connection = { isThere } as unknown as OwnConnection

beforeEach(() => void vi.useFakeTimers())
afterEach(() => void vi.useRealTimers())

describe('the connection', () => {
  function setUp(isOn: boolean) {
    const settings = new SettingsStore(openDatabase(':memory:'), 'D:\\Videos')
    settings.set({ onlyFreeConnection: isOn })
    let say: ((connection: Connection) => void) | undefined
    const watchConnection = vi.fn((tell: (connection: Connection) => void) => {
      say = tell
      return () => (say = undefined)
    })
    const onChange = vi.fn()
    const guard = new ConnectionGuard({ settings, watchConnection, connection }, onChange)
    return { settings, guard, onChange, watchConnection, say: (now: Connection) => say?.(now) }
  }

  it('is not even looked at while the setting is off', () => {
    const { guard, watchConnection } = setUp(false)
    expect(guard.mayDownload()).toBe(true)
    expect(watchConnection).not.toHaveBeenCalled()
  })

  it.each([
    ['free', true],
    ['unknown', true],
    ['costs-data', false],
    ['none', false],
  ] as const)('"%s" lets downloads run: %s', async (connection, expected) => {
    const { guard, say } = setUp(true)
    const answer = guard.mayDownload()
    say(connection)
    expect(await answer).toBe(expected)
  })

  it('lets downloads run when the system never answers', async () => {
    const answer = setUp(true).guard.mayDownload()
    await vi.advanceTimersByTimeAsync(5000)
    expect(await answer).toBe(true)
  })

  it('tells about changes that matter, and lets everything run when it is switched off', () => {
    const { settings, guard, onChange, say } = setUp(true)
    say('free')
    expect(onChange).not.toHaveBeenCalled()
    say('costs-data')
    expect(onChange).toHaveBeenCalledTimes(1)
    settings.set({ onlyFreeConnection: false })
    guard.applySetting()
    expect(onChange).toHaveBeenCalledTimes(2)
    expect(guard.hasToWait).toBe(false)
    guard.applySetting()
    expect(onChange).toHaveBeenCalledTimes(2)
  })
})

describe('work behind other apps that Android ended', () => {
  it('waits whatever the connection is, until the user is back', () => {
    const settings = new SettingsStore(openDatabase(':memory:'), 'D:\\Videos')
    const onChange = vi.fn()
    const guard = new ConnectionGuard(
      { settings, connection, watchConnection: () => () => undefined },
      onChange,
    )
    guard.setTimeOver(true)
    guard.setTimeOver(true)
    expect(onChange).toHaveBeenCalledTimes(1)
    expect([guard.mayDownload(), guard.hasToWait, guard.isMissing]).toEqual([false, true, true])
    expect(guard.reason).toContain('Open Grabmux to go on')
    guard.setTimeOver(false)
    expect(onChange).toHaveBeenCalledTimes(2)
    expect(guard.mayDownload()).toBe(true)
  })
})

describe('a queue that waits for the connection', () => {
  function setUp(...ids: string[]) {
    const connection = { isFree: false }
    const started: string[] = []
    const held: [string, boolean][] = []
    const ends: number[] = []
    const queue = new DownloadQueue(new QueueStore(openDatabase(':memory:')), {
      run: async ({ videoId }: SavedQueueItem) => {
        started.push(videoId)
        await Promise.resolve()
        return { result: 'saved' }
      },
      onChange: () => undefined,
      onEnd: ({ saved }) => ends.push(saved),
      mayDownload: () => connection.isFree,
      onHold: ({ videoId }, isNew) => held.push([videoId, isNew]),
      describeHold: (id) => ({ id, message: 'Waiting', bytes: null, canAllow: true }),
    })
    const added = ids.map((id) => queue.add({ id, title: id }, best))
    const settle = () => vi.advanceTimersByTimeAsync(10)
    return { queue, connection, started, held, ends, added, settle }
  }

  it('starts nothing, says which one is the first, and goes on by itself', async () => {
    const { queue, connection, started, held, ends, added, settle } = setUp('a', 'b')
    queue.start()
    await settle()
    expect(started).toEqual([])
    expect(held).toEqual([['a', true]])
    expect(queue.isRunning).toBe(false)
    expect(queue.state()).toMatchObject({ isRunning: true, hold: { id: added[0] }, stop: null })
    expect(ends).toEqual([])

    connection.isFree = true
    queue.goOn()
    await settle()
    expect(started).toEqual(['a', 'b'])
    expect(ends).toEqual([2])
    expect(queue.state()).toMatchObject({ isRunning: false, hold: null })
  })

  it('downloads only the one that the user allowed, and tells nothing twice', async () => {
    const { queue, started, held, added, settle } = setUp('a', 'b')
    queue.start()
    await settle()
    queue.allowData(added[1]!)
    await settle()
    expect(started).toEqual(['b'])
    expect(held).toEqual([
      ['a', true],
      ['a', false],
    ])
    expect(queue.state().items.map(({ state }) => state)).toEqual(['waiting', 'done'])
  })

  it('keeps videos waiting that the user did not start', async () => {
    const { queue, connection, started, added, settle } = setUp('a', 'b')
    queue.startOnly(added[1]!)
    await settle()
    expect(queue.state()).toMatchObject({ hold: { id: added[1] } })
    connection.isFree = true
    queue.goOn()
    await settle()
    expect(started).toEqual(['b'])
  })

  it('ends when the last one that waits is taken out', async () => {
    const { queue, ends, added, settle } = setUp('a')
    queue.start()
    await settle()
    queue.remove([added[0]!])
    await settle()
    expect(queue.state()).toMatchObject({ items: [], isRunning: false, hold: null })
    expect(ends).toEqual([0])
  })
})

it('keeps the system awake while downloading, and only for some minutes while waiting', () => {
  const says: boolean[] = []
  const awake = new StayAwake((hasWork) => says.push(hasWork))
  awake.update({ isWorking: true, isWaiting: false })
  awake.update({ isWorking: false, isWaiting: true })
  vi.advanceTimersByTime(9 * 60_000)
  expect(says).toEqual([true, true])
  vi.advanceTimersByTime(60_000)
  awake.update({ isWorking: false, isWaiting: true })
  expect(says).toEqual([true, true, false, false])
  awake.update({ isWorking: true, isWaiting: false })
  awake.update({ isWorking: false, isWaiting: false })
  expect(says.slice(-2)).toEqual([true, false])
})
