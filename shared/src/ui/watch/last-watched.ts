import type { historyEntries } from '@shared/ui/saved/history-view'
import { useWatchStore } from './watch-store'

type Entries = ReturnType<typeof historyEntries>

/** How many of the saved videos are drawn, in whole steps. The one that was watched last is always among them. */
export function useShownCount(entries: Entries, count: number, step: number): number {
  const last = useWatchStore((state) => state.last)
  const at =
    last === null ? -1 : entries.findIndex(({ kind, item }) => kind === 'saved' && item.id === last)
  return Math.max(count, Math.ceil((at + 1) / step) * step)
}
