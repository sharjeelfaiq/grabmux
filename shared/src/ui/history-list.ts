import type { FailedList, HistoryList } from '@shared/api'
import { formatBytes } from '@shared/format-bytes'
import { explain } from '@shared/failures'
import { qualityName } from '@shared/quality'
import { siteOf } from '@shared/sites'
import { countFiles } from '@shared/split'
import { isStatus, STATUS_NAME } from '@shared/status'
import { useCopyStore } from './copy-store'
import { useHistoryStore, type HistoryFilter } from './history-store'
import { useQueueStore } from './queue-store'

const FILTERS = [
  { value: 'all', label: 'All' },
  { value: 'video', label: 'Videos' },
  { value: 'sound', label: 'Sound' },
] as const satisfies readonly { value: HistoryFilter; label: string }[]
const PHOTO_FILTER = { value: 'photo', label: 'Photos' } as const
const FAILED_FILTER = { value: 'failed', label: 'Failed' } as const

type SavedVideo = HistoryList[number]
type HistoryEntry =
  | { kind: 'saved'; key: string; time: number; item: SavedVideo }
  | { kind: 'failed'; key: string; time: number; item: FailedList[number] }

const kindOf = ({ quality, file }: SavedVideo): HistoryFilter => {
  if (/\.(jpe?g|png|webp|gif)$/i.test(file)) return 'photo'
  return quality.kind === 'audio' ? 'sound' : 'video'
}

/** Both lists as one, with the newest first. */
function historyEntries(
  saved: HistoryList,
  failed: FailedList,
  filter: HistoryFilter,
): HistoryEntry[] {
  const isWanted = (item: SavedVideo) => filter === 'all' || filter === kindOf(item)
  const entries: HistoryEntry[] = [
    ...(filter === 'failed' ? [] : saved.filter(isWanted)).map(
      (item) => ({ kind: 'saved', key: `saved-${item.id}`, time: item.finishedAt, item }) as const,
    ),
    ...(filter === 'all' || filter === 'failed' ? failed : []).map(
      (item) => ({ kind: 'failed', key: `failed-${item.id}`, time: item.failedAt, item }) as const,
    ),
  ]
  return entries.sort((a, b) => b.time - a.time)
}

const totalText = (saved: HistoryList): string => {
  const sizes = saved.flatMap((item) => (item.files ?? [item]).flatMap(({ bytes }) => bytes ?? []))
  return `${countFiles(sizes.length)}, ${formatBytes(sizes.reduce((all, bytes) => all + bytes, 0))}`
}

/** What both apps show under Saved. */
export function useHistoryList() {
  const { items, failed: all, filter: wanted } = useHistoryStore()
  const queue = useQueueStore((state) => state.queue)
  // Those that are tried again, or can be, have their place in the queue.
  const failed = all.filter(
    ({ videoId }) =>
      !queue?.items.some((item) => item.videoId === videoId && item.state !== 'done'),
  )
  const saved = items ?? []
  const hasFailed = failed.length > 0
  const filters = [
    ...FILTERS,
    ...(saved.some((item) => kindOf(item) === 'photo') ? [PHOTO_FILTER] : []),
    ...(hasFailed ? [FAILED_FILTER] : []),
  ]
  const filter = filters.some(({ value }) => value === wanted) ? wanted : 'all'
  return {
    entries: historyEntries(saved, failed, filter),
    filter,
    filters,
    /** How many files are still there, and what they take up. */
    total: saved.some(({ bytes }) => bytes !== null) ? totalText(saved) : null,
    /** Nothing at all, also when only a part is shown. */
    isEmpty: saved.length === 0 && !hasFailed,
  }
}

/** The line below the title of a saved video. */
export const savedFacts = ({ videoId, quality, bytes, files }: SavedVideo): string =>
  [
    isStatus(videoId) ? STATUS_NAME : qualityName(quality),
    files && countFiles(files.length),
    bytes !== null && formatBytes(bytes),
  ]
    .filter(Boolean)
    .join(', ')

export const MISSING_FILE = 'Missing: the file was moved, renamed or deleted.'

/** One failed download, and what its buttons do. */
export function useFailedRow(item: FailedList[number]) {
  const { retry, removeFailed } = useHistoryStore()
  const { copyLink } = useCopyStore()
  const { title, message } = explain(item.failure, siteOf(item.videoId))
  return {
    reason: `Not saved: ${title}`,
    message,
    retry: () => void retry(item.id),
    copyLink: () => void copyLink(item),
    remove: () => void removeFailed(item.id),
  }
}

/** What to say below the entry whose link was copied last. */
export const useCopied = (item: { id: number; videoId: string }): string | null =>
  useCopyStore(({ copied }) =>
    copied?.id === item.id && copied.videoId === item.videoId ? copied.note : null,
  )
