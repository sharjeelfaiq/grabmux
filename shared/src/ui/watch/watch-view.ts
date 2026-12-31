import { useWatchStore } from './watch-store'

/** What is being watched now. */
export function useWatched() {
  const { list, at } = useWatchStore()
  const kindAt = (at: number) => (list?.[at]?.kind === 'photo' ? 'photo' : 'video')
  return {
    now: list?.[at] ?? null,
    nextLabel: `Next ${kindAt(at + 1)}`,
    beforeLabel: `${kindAt(at - 1) === 'photo' ? 'Photo' : 'Video'} before this one`,
    hasBefore: at > 0,
    hasNext: list !== null && at < list.length - 1,
  }
}

/** A video plays in Grabmux now. */
export function isWatching(): boolean {
  const { list, at, isPaused } = useWatchStore.getState()
  return list?.[at]?.kind === 'video' && !isPaused
}
