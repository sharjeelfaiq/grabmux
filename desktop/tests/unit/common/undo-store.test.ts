import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { GrabmuxApi } from '@shared/api'
import { removalText, useUndoStore } from '@shared/ui/common/undo-store'

const forgetRemoved = vi.fn(() => Promise.resolve(null))
const undo = vi.fn(() => Promise.resolve())
const shown = () => {
  const { removal } = useUndoStore.getState()
  return removal && removalText(removal)
}
const offer = (from: 'history' | 'queue' | 'download', ...titles: string[]) =>
  useUndoStore.getState().offer({ from, titles, undo })

beforeEach(() => {
  const [onDownloadEvent, onQueueChange] = [vi.fn(), vi.fn()]
  globalThis.grabmux = {
    forgetRemoved,
    onDownloadEvent,
    onQueueChange,
  } as Partial<GrabmuxApi> as GrabmuxApi
})
afterEach(() => {
  useUndoStore.setState({ removal: null })
  vi.clearAllMocks()
})

it('stays until it is closed, and then it is too late', async () => {
  vi.useFakeTimers()
  offer('history', 'Kite')
  expect(shown()).toBe('Removed from the history: Kite')
  // Somebody may still read it.
  vi.advanceTimersByTime(3_600_000)
  vi.useRealTimers()
  expect(shown()).not.toBeNull()
  expect(forgetRemoved).not.toHaveBeenCalled()
  useUndoStore.getState().close()
  expect(shown()).toBeNull()
  expect(forgetRemoved).toHaveBeenCalledExactlyOnceWith({ from: 'history' })
  await useUndoStore.getState().undo()
  expect(undo).not.toHaveBeenCalled()
  // Nothing is there to close any more.
  useUndoStore.getState().close()
  expect(forgetRemoved).toHaveBeenCalledOnce()
})

it('is closed by turning to something else, and by nothing before', async () => {
  const { followUndo } = await import('@shared/ui/follow-undo')
  const { useAppStore } = await import('@shared/ui/app/app-store')
  const { useVideoStore } = await import('@shared/ui/video/video-store')
  const { useChoiceStore } = await import('@shared/ui/saved/choice-store')
  const { useWatchStore } = await import('@shared/ui/watch/watch-store')
  const stop = followUndo()
  const ways = [
    () => useAppStore.getState().openPart('downloading'),
    () => useAppStore.getState().openPage('settings'),
    () => useVideoStore.setState({ state: { status: 'loading' } }),
    () => useWatchStore.setState({ list: [] }),
    () => useChoiceStore.getState().choose(['saved-1']),
  ]
  for (const turn of ways) {
    offer('queue', 'Kite')
    useAppStore.getState().openGroup('Saving')
    expect(shown()).toBe('Removed from the queue: Kite')
    turn()
    expect(shown()).toBeNull()
  }
  // What was chosen is removed together, and that alone does not close the line.
  offer('history', 'Kite')
  useChoiceStore.getState().end()
  useWatchStore.setState({ list: null })
  useVideoStore.setState({ state: { status: 'empty' } })
  expect(shown()).not.toBeNull()
  stop()
})

it('takes back several removals from one list together', async () => {
  offer('history', 'Kite')
  offer('history', 'Sea')
  expect(shown()).toBe('Removed from the history: 2 videos')
  await useUndoStore.getState().undo()
  expect(undo).toHaveBeenCalledOnce()
  expect(shown()).toBeNull()
  expect(forgetRemoved).not.toHaveBeenCalled()
})

it('gives up one list for another', () => {
  offer('history', 'Kite')
  offer('download', 'Sea')
  expect(forgetRemoved).toHaveBeenCalledExactlyOnceWith({ from: 'history' })
  expect(shown()).toBe('Stopped: Sea')
})
