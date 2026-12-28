import type { FailedList, HistoryList } from '@shared/api'
import { formatBytes } from '@shared/common/format-bytes'
import { explain } from '@shared/facts/problems/failures'
import { qualityName } from '@shared/facts/video/quality'
import { siteOf } from '@shared/facts/sites/sites'
import { countFiles } from '@shared/facts/parts/split'
import { isStatus, STATUS_NAME } from '@shared/facts/statuses/status'
import { useCollectionStore } from './collection-store'
import { useCopyStore } from './copy-store'
import { shortDay } from '@shared/ui/common/date-text'
import { useHistoryStore } from './history-store'
import {
  canSearch,
  historyEntries,
  inCollection,
  isWhole,
  kindOf,
  ORDERS,
  placesIn,
  WHOLE_HISTORY,
  type HistoryFilter,
  type SavedVideo,
} from './history-view'
import { useQueueStore } from '@shared/ui/queue/queue-store'
import { words } from '@shared/ui/common/words'

const FILTERS = [
  { value: 'all', label: 'All' },
  { value: 'video', label: 'Videos' },
  { value: 'sound', label: 'Sound' },
] as const satisfies readonly { value: HistoryFilter; label: string }[]
const PHOTO_FILTER = { value: 'photo', label: 'Photos' } as const
/** Above the statuses on the phone, with the same words as under Saved. */
export const STATUS_FILTERS = [FILTERS[0], FILTERS[1], PHOTO_FILTER] as const
const FAILED_FILTER = { value: 'failed', label: 'Not saved' } as const

const totalText = (saved: HistoryList): string => {
  const sizes = saved.flatMap((item) => (item.files ?? [item]).flatMap(({ bytes }) => bytes ?? []))
  return `${countFiles(sizes.length)}, ${formatBytes(sizes.reduce((all, bytes) => all + bytes, 0))}`
}

/** What both apps show under Saved. */
export function useHistoryList() {
  const { items, failed: all, filter: wanted, view: wantedView, changeView } = useHistoryStore()
  const { collection } = wantedView
  const queue = useQueueStore((state) => state.queue)
  // Those that are tried again, or can be, have their place in the queue.
  const queued = new Set(
    queue?.items.flatMap(({ videoId, state }) => (state === 'done' ? [] : videoId)),
  )
  const isFailed = all.filter(({ videoId }) => !queued.has(videoId))
  const failed = collection === null ? isFailed : []
  const saved = inCollection(items ?? [], collection)
  const hasFailed = failed.length > 0
  const filters = [
    ...FILTERS,
    ...(saved.some((item) => kindOf(item) === 'photo') ? [PHOTO_FILTER] : []),
    ...(hasFailed ? [FAILED_FILTER] : []),
  ]
  const filter = filters.some(({ value }) => value === wanted) ? wanted : 'all'
  const everything = [...saved, ...failed]
  const places = placesIn(everything)
  // The last video of the chosen site may be gone.
  const isPlace = places.some(({ value }) => value === wantedView.place)
  const view = isPlace ? wantedView : { ...wantedView, place: 'all' as const }
  const entries = historyEntries(saved, failed, filter, view)
  const isPart = view.words.trim() !== '' || view.place !== 'all'
  const isEmptyCollection = collection !== null && saved.length === 0
  const counted = isPart
    ? entries.flatMap((entry) => (entry.kind === 'saved' ? entry.item : []))
    : saved
  return {
    entries,
    /** Null while there are only a few. */
    search: canSearch(everything.length, view)
      ? { view, places, orders: ORDERS, change: changeView }
      : null,
    /** What to say when nothing is shown. */
    nothing: isEmptyCollection
      ? 'Nothing is in this collection yet. Choose what belongs in it.'
      : isWhole(view)
        ? 'None of the saved files is of this kind.'
        : 'Nothing that you saved matches this search.',
    filter,
    filters,
    /** How many of the files are still there, and what they take up. */
    total: counted.some(({ bytes }) => bytes !== null) ? totalText(counted) : null,
    /** Nothing at all, also when only a part is shown. */
    isEmpty: collection === null && saved.length === 0 && !hasFailed,
    /** Its number, to put videos in. */
    emptyCollection: isEmptyCollection ? collection : null,
  }
}
export type HistorySearch = NonNullable<ReturnType<typeof useHistoryList>['search']>

/** What the user has to know before a file is deleted. */
export function deleteTexts({ title, bytes, files }: SavedVideo) {
  const there = files?.filter((file) => file.bytes !== null).length ?? 1
  const what = there === 1 ? 'file' : 'files'
  const size = [there > 1 && countFiles(there), formatBytes(bytes ?? 0)].filter(Boolean).join(', ')
  return {
    title: there === 1 ? 'Delete this file?' : `Delete these ${there} files?`,
    name: `${title} (${size})`,
    note: `${there === 1 ? words.deletedFile : words.deletedFiles} The video also leaves this list.`,
    keep: `Keep the ${what}`,
    delete: `Delete the ${what}`,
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

/** The same in a few words: when it was saved, and how large it is. */
export const shortFacts = ({ finishedAt, bytes, files }: SavedVideo): string =>
  [shortDay(finishedAt), files && countFiles(files.length), bytes !== null && formatBytes(bytes)]
    .filter(Boolean)
    .join(', ')

/** Saved and failed videos with these words in the title, the newest first. */
export function useMatches(wanted: string) {
  const { items, failed } = useHistoryStore()
  if (wanted.trim() === '') return []
  return historyEntries(items ?? [], failed, 'all', { ...WHOLE_HISTORY, words: wanted })
}

/** The same, only in the collection that is open under Saved. Null if there is none. */
export function useCollectionMatches(wanted: string) {
  const { view, items } = useHistoryStore()
  const name = useCollectionStore(({ list }) => list.find(({ id }) => id === view.collection)?.name)
  if (name === undefined || wanted.trim() === '') return null
  const search = { ...WHOLE_HISTORY, collection: view.collection, words: wanted }
  const found = historyEntries(items ?? [], [], 'all', search)
  return found.length > 0 ? { id: view.collection, name, found } : null
}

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
