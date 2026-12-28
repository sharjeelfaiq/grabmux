import { create } from 'zustand'
import { useHistoryStore } from './history-store'

/** When the user looked at the saved videos last. What was there at the start is not new. */
const useSeen = create(() => ({ at: Date.now() }))

/** Call it while Saved is open, also when something comes. */
export const seeSaved = (): void => useSeen.setState({ at: Date.now() })

/** How many videos were saved since then. */
export function useNewSaved(): number {
  const { at } = useSeen()
  return useHistoryStore(
    ({ items }) => items?.filter(({ finishedAt }) => finishedAt > at).length ?? 0,
  )
}

/** For a screen reader, in place of the point beside it. */
export const savedLabel = (fresh: number): string => (fresh > 0 ? `Saved, ${fresh} new` : 'Saved')
