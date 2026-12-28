import type { FailedList, HistoryList } from '@shared/api'
import { titleHas } from '@shared/facts/lists/list-filter'
import { isKnown, SITE_IDS, siteOf, SITES, type KnownSite } from '@shared/facts/sites/sites'
import { isStatus, STATUS_NAME } from '@shared/facts/statuses/status'

export type HistoryFilter = 'all' | 'video' | 'sound' | 'photo' | 'failed'
/** All sites that nobody tested are one place. */
type Place = 'all' | 'status' | 'other' | KnownSite

/** What the user wants to see of the saved videos, and in which order. */
export interface HistoryView {
  words: string
  place: Place
  order: 'newest' | 'largest'
  /** Only the videos of this one. Null for all. */
  collection: number | null
}
export const WHOLE_HISTORY: HistoryView = {
  words: '',
  place: 'all',
  order: 'newest',
  collection: null,
}

export const ORDERS: { value: HistoryView['order']; label: string }[] = [
  { value: 'newest', label: 'Newest first' },
  { value: 'largest', label: 'Largest first' },
]

/** Fewer are seen at a glance, and need no search. */
const FEW = 8

export type SavedVideo = HistoryList[number]
type HistoryEntry =
  | { kind: 'saved'; key: string; time: number; bytes: number; item: SavedVideo }
  | { kind: 'failed'; key: string; time: number; bytes: number; item: FailedList[number] }

export const isPicture = (file: string): boolean => /\.(jpe?g|png|webp|gif)$/i.test(file)

export const kindOf = ({ quality, file }: SavedVideo): HistoryFilter | 'text' => {
  if (quality.kind === 'files' && !/\.(jpe?g|png)$/i.test(file)) return 'text'
  if (isPicture(file)) return 'photo'
  return quality.kind === 'audio' ? 'sound' : 'video'
}

function placeOf({ videoId }: { videoId: string }): Place {
  if (isStatus(videoId)) return 'status'
  const site = siteOf(videoId)
  return isKnown(site) ? site : 'other'
}

/** The sites that the history has, or nothing if there is only one. */
export function placesIn(all: readonly { videoId: string }[]): { value: Place; label: string }[] {
  const present = new Set(all.map(placeOf))
  if (present.size < 2) return []
  return [
    { value: 'all', label: 'All sites' },
    ...SITE_IDS.filter((site) => present.has(site)).map((value) => ({
      value,
      label: SITES[value],
    })),
    ...(present.has('other') ? [{ value: 'other' as const, label: 'Other sites' }] : []),
    ...(present.has('status') ? [{ value: 'status' as const, label: STATUS_NAME }] : []),
  ]
}

/** Also when it is only a collection. */
export const isWhole = ({ words, place, order }: HistoryView): boolean =>
  words.trim() === '' && place === 'all' && order === 'newest'

/** The videos of a collection, or all. */
export const inCollection = (saved: HistoryList, id: number | null): HistoryList =>
  id === null ? saved : saved.filter(({ collections }) => collections?.includes(id))

/** A few videos need no search, unless one is going on. */
export const canSearch = (count: number, view: HistoryView): boolean =>
  count > FEW || !isWhole(view)

/** Both lists as one. A file that is not there any more has no size, and neither has a failed one. */
export function historyEntries(
  saved: HistoryList,
  failed: FailedList,
  filter: HistoryFilter,
  { words, place, order, collection }: HistoryView,
): HistoryEntry[] {
  const hasWords = titleHas(words)
  // Also with the title of the site, if the user has changed it.
  const isWanted = (item: { videoId: string; title: string; siteTitle?: string | undefined }) =>
    (place === 'all' || place === placeOf(item)) &&
    (hasWords(item.title) || hasWords(item.siteTitle ?? ''))
  const entries: HistoryEntry[] = []
  for (const item of inCollection(saved, collection)) {
    if ((filter !== 'all' && filter !== kindOf(item)) || !isWanted(item)) continue
    const { id, finishedAt: time, bytes } = item
    entries.push({ kind: 'saved', key: `saved-${id}`, time, bytes: bytes ?? 0, item })
  }
  // One that was not saved is in no collection.
  const showsFailed = collection === null && (filter === 'all' || filter === 'failed')
  for (const item of showsFailed ? failed : []) {
    if (!isWanted(item)) continue
    entries.push({ kind: 'failed', key: `failed-${item.id}`, time: item.failedAt, bytes: 0, item })
  }
  const bySize = order === 'largest'
  return entries.sort((a, b) => (bySize ? b.bytes - a.bytes : 0) || b.time - a.time)
}
