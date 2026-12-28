import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { LostInternet } from '@shared/backend/internet/lost-internet'
import { classifyFailure } from '@shared/backend/downloads/classify-failure'
import { BlockedSites } from '@shared/backend/queue/blocked-sites'
import { StayAwake } from '@shared/backend/app/stay-awake'

const MINUTE = 60_000
beforeEach(() => void vi.useFakeTimers())
afterEach(() => void vi.useRealTimers())

function setUp() {
  const net = { isThere: false }
  const look = vi.fn(() => Promise.resolve(net.isThere))
  const onBack = vi.fn()
  return { net, look, onBack, lost: new LostInternet(look, onBack) }
}

it.each([5, 30])('goes on within a minute after %i minutes without internet', async (minutes) => {
  const { net, look, onBack, lost } = setUp()
  expect(lost.lose('a')).toBe(true)
  await vi.advanceTimersByTimeAsync(minutes * MINUTE)
  expect([lost.isLost, onBack.mock.calls.length]).toEqual([true, 0])
  // At once, after 5, 15, 35 and 65 seconds, and then once a minute.
  expect(look.mock.calls.length).toBeLessThanOrEqual(minutes + 4)
  net.isThere = true
  await vi.advanceTimersByTimeAsync(MINUTE)
  expect([lost.isLost, onBack.mock.calls.length]).toEqual([false, 1])
  // It does not look any more.
  const { length } = look.mock.calls
  await vi.advanceTimersByTimeAsync(10 * MINUTE)
  expect(look).toHaveBeenCalledTimes(length)
})

it('gives up on a video that loses the internet three times while it is there', async () => {
  const { net, onBack, lost } = setUp()
  net.isThere = true
  for (const answer of [true, true, false]) {
    expect(lost.lose('a')).toBe(answer)
    await vi.advanceTimersByTimeAsync(0)
  }
  expect(onBack).toHaveBeenCalledTimes(2)
  // Another video, and a real loss in between, begin to count again.
  expect(lost.lose('b')).toBe(true)
  await vi.advanceTimersByTimeAsync(0)
  net.isThere = false
  expect(lost.lose('b')).toBe(true)
  await vi.advanceTimersByTimeAsync(0)
  net.isThere = true
  await vi.advanceTimersByTimeAsync(MINUTE)
  expect(lost.lose('b')).toBe(true)
})

it('looks at once when the user is back, and never after it was closed', async () => {
  const { net, look, onBack, lost } = setUp()
  lost.lose('a')
  await vi.advanceTimersByTimeAsync(20 * MINUTE)
  net.isThere = true
  lost.lookNow()
  await vi.advanceTimersByTimeAsync(0)
  expect(onBack).toHaveBeenCalledTimes(1)
  net.isThere = false
  lost.lose('a')
  await vi.advanceTimersByTimeAsync(0)
  lost.close()
  look.mockClear()
  await vi.advanceTimersByTimeAsync(20 * MINUTE)
  expect(look).not.toHaveBeenCalled()
})

it('takes an error of the site for that, and stops after three in a row', () => {
  const output = 'ERROR: [download] Got error: HTTP Error 503: Service Unavailable. Giving up'
  expect(classifyFailure(output)).toBe('server')
  const sites = new BlockedSites(0)
  const block = { failure: { kind: 'server', log: null }, message: '' } as const
  const fail = (id: string) => {
    const isBlocked = sites.add(id, block)
    sites.asked(id, 'failed')
    return isBlocked
  }
  expect([fail('a'), fail('b')]).toEqual([false, false])
  sites.asked('c', 'saved')
  expect([fail('d'), fail('e'), fail('tiktok:1'), fail('f')]).toEqual([false, false, false, true])
  expect(sites.has('g')).toBe(true)
  sites.clear()
  expect(sites.has('g')).toBe(false)
})

it('keeps the device awake for an hour while the internet is gone', () => {
  const says: boolean[] = []
  const awake = new StayAwake((hasWork) => says.push(hasWork))
  awake.update({ isWorking: false, isWaiting: true, isLost: true })
  vi.advanceTimersByTime(59 * MINUTE)
  expect(says).toEqual([true])
  vi.advanceTimersByTime(MINUTE)
  expect(says).toEqual([true, false])
})
