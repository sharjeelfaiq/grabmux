import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { GrabmuxApi } from '@shared/api'
import { removalText, showUndoFor, useUndoStore } from '@shared/ui/common/undo-store'

const forgetRemoved = vi.fn(() => Promise.resolve(null))
const undo = vi.fn(() => Promise.resolve())
const shown = () => {
  const { removal } = useUndoStore.getState()
  return removal && removalText(removal)
}
const offer = (from: 'history' | 'queue' | 'download', ...titles: string[]) =>
  useUndoStore.getState().offer({ from, titles, undo })

beforeEach(() => {
  vi.useFakeTimers()
  globalThis.grabmux = { forgetRemoved } as Partial<GrabmuxApi> as GrabmuxApi
})
afterEach(() => {
  vi.runAllTimers()
  vi.useRealTimers()
  vi.clearAllMocks()
})

it('stays for ten seconds, and then it is too late', async () => {
  offer('history', 'Kite')
  expect(shown()).toBe('Removed from the history: Kite')
  vi.advanceTimersByTime(9_900)
  expect(shown()).not.toBeNull()
  expect(forgetRemoved).not.toHaveBeenCalled()
  vi.advanceTimersByTime(200)
  expect(shown()).toBeNull()
  expect(forgetRemoved).toHaveBeenCalledExactlyOnceWith({ from: 'history' })
  await useUndoStore.getState().undo()
  expect(undo).not.toHaveBeenCalled()
})

it('stays while someone is on it, and as long as the phone says', () => {
  offer('queue', 'Kite')
  useUndoStore.getState().hold()
  vi.advanceTimersByTime(60_000)
  expect(shown()).toBe('Removed from the queue: Kite')
  useUndoStore.getState().release()
  vi.advanceTimersByTime(10_100)
  expect(shown()).toBeNull()

  showUndoFor(30_000)
  offer('queue', 'Kite')
  vi.advanceTimersByTime(29_000)
  expect(shown()).not.toBeNull()
  showUndoFor(10_000)
})

it('takes back several removals from one list together', async () => {
  offer('history', 'Kite')
  offer('history', 'Sea')
  expect(shown()).toBe('Removed from the history: 2 videos')
  await useUndoStore.getState().undo()
  expect(undo).toHaveBeenCalledOnce()
  expect(shown()).toBeNull()
  vi.runAllTimers()
  expect(forgetRemoved).not.toHaveBeenCalled()
})

it('gives up one list for another', () => {
  offer('history', 'Kite')
  offer('download', 'Sea')
  expect(forgetRemoved).toHaveBeenCalledExactlyOnceWith({ from: 'history' })
  expect(shown()).toBe('Stopped: Sea')
})
