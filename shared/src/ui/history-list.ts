import type { FailedList, HistoryList, QueueState } from '@shared/api'
import { explain } from '@shared/failures'
import { siteOf } from '@shared/sites'
import { useAgainStore } from './again-store'
import { byDay } from './date-text'
import { useHistoryStore, type HistoryFilter } from './history-store'
import { useQueueStore } from './queue-store'

export const HISTORY_FILTERS = [
  { value: 'all', label: 'All' },
  { value: 'saved', label: 'Saved' },
  { value: 'failed', label: 'Failed' },
] as const satisfies readonly { value: HistoryFilter; label: string }[]

type HistoryEntry =
  | { kind: 'saved'; key: string; time: number; item: HistoryList[number] }
  | { kind: 'failed'; key: string; time: number; item: FailedList[number] }

/** Both lists as one, with the newest first. */
function historyEntries(
  saved: HistoryList | null,
  failed: FailedList,
  filter: HistoryFilter,
): HistoryEntry[] {
  const entries: HistoryEntry[] = []
  if (filter !== 'failed') {
    for (const item of saved ?? []) {
      entries.push({ kind: 'saved', key: `saved-${item.id}`, time: item.finishedAt, item })
    }
  }
  if (filter !== 'saved') {
    for (const item of failed) {
      entries.push({ kind: 'failed', key: `failed-${item.id}`, time: item.failedAt, item })
    }
  }
  return entries.sort((a, b) => b.time - a.time)
}

/** Whether this video is on its way again. */
function secondTry(queue: QueueState | null, videoId: string): string | null {
  const found = queue?.items.filter((item) => item.videoId === videoId) ?? []
  if (found.some(({ state }) => state === 'running')) return 'It is being tried again now.'
  return found.some(({ state, isStarted }) => state === 'waiting' && isStarted)
    ? 'It waits for its turn in the queue.'
    : null
}

/** What both apps show on the page History. */
export function useHistoryList() {
  const { items, failed, filter } = useHistoryStore()
  const hasFailed = failed.length > 0
  const entries = historyEntries(items, failed, hasFailed ? filter : 'all')
  return {
    days: byDay(entries),
    hasFailed,
    isLoaded: items !== null,
    /** Nothing at all, also when only a part is shown. */
    isEmpty: items?.length === 0 && !hasFailed,
  }
}

/** One failed download, and what its buttons do. */
export function useFailedRow(item: FailedList[number]) {
  const { retry, removeFailed } = useHistoryStore()
  const { copyLink } = useAgainStore()
  const again = useQueueStore(({ queue }) => secondTry(queue, item.videoId))
  const { title, message } = explain(item.failure, siteOf(item.videoId))
  return {
    reason: `Not saved: ${title}`,
    message,
    again,
    retry: () => void retry(item.id),
    copyLink: () => void copyLink(item),
    remove: () => void removeFailed(item.id),
  }
}

/** What to say below the row whose link was copied last. */
export const useCopied = (item: { id: number; videoId: string }): string | null =>
  useAgainStore(({ copied }) =>
    copied?.id === item.id && copied.videoId === item.videoId ? copied.note : null,
  )
