import type { ListEntry } from '@shared/api'
import { countVideos } from '@shared/common/count-videos'
import {
  filterFor,
  inOrder,
  isRoughDay,
  needsLength,
  NO_FILTER,
  readLength,
  yearsOf,
  type ListFilter,
  type ListOrder,
  type Period,
  type PlacedEntry,
} from '@shared/facts/lists/list-filter'
import type { Failure } from '@shared/facts/problems/failures'
import type { ListLink } from '@shared/facts/lists/list-link'
import { siteOf, type Site } from '@shared/facts/sites/sites'

/** What the user wants to see of a list, and in which order. */
export interface ListView {
  filter: ListFilter
  order: ListOrder
  changeFilter: (change: Partial<ListFilter>) => void
  changeOrder: (order: ListOrder) => void
  /** These were read one by one, because the list did not tell enough about them. */
  wasRead: ReadonlySet<string>
  /** How far that is. */
  reading: { done: number; all: number } | null
  /** Why it stopped before the end. */
  readProblem: Failure | null
  readMissing: () => Promise<void>
  stopReading: () => void
}

type Viewed = Pick<ListView, 'filter' | 'order' | 'wasRead'> & { entries: ListEntry[] }

interface Shown {
  videos: PlacedEntry[]
  /** Videos that have to be read before anyone can say whether they match, or where they go. */
  missing: ListEntry[]
}

export const NEW_VIEW = {
  filter: NO_FILTER,
  order: 'list' as const,
  wasRead: new Set<string>(),
  reading: null,
  readProblem: null,
}

const lengthProblem = (text: string) =>
  readLength(text) === undefined ? 'Write a length in minutes like 5 or 2.5, or like 1:30.' : null

const isFiltered = (filter: ListFilter): boolean =>
  filter.words.trim() !== '' || needsLength(filter) || filter.period !== 'any'

let last: { of: Viewed; shown: Shown } | undefined

/** What the list shows. Kept until something changes, because a list can have thousands of videos. */
export function shownOf({ entries, filter, order, wasRead }: Viewed): Shown {
  const of = last?.of
  if (
    last &&
    of?.entries === entries &&
    of.filter === filter &&
    of.order === order &&
    of.wasRead === wasRead
  ) {
    return last.shown
  }
  const matches = filterFor(filter, Date.now())
  const videos: PlacedEntry[] = []
  const missing = new Map<string, ListEntry>()
  for (const placed of inOrder(entries, order)) {
    const { entry } = placed
    const answer = matches(entry)
    if (answer) videos.push(placed)
    const isUnknown = answer === undefined || (answer && order === 'newest' && !entry.publishedOn)
    if (isUnknown && !entry.problem && !wasRead.has(entry.id)) missing.set(entry.id, entry)
  }
  const shown = { videos, missing: [...missing.values()] }
  last = { of: { entries, filter, order, wasRead }, shown }
  return shown
}

/** The parts of the store of the list that belong to this. */
export function createView(
  set: (change: Partial<ListView> & { entries?: ListEntry[]; asked?: null }) => void,
  get: () => Viewed & Pick<ListView, 'reading'>,
  /** Ticks follow a rule like "the newest 10" also when other videos are shown. */
  onFilter: () => void,
): ListView {
  /** Changes when the reading must not go on. */
  let turn = 0
  const stopReading = () => {
    turn++
    set({ reading: null })
  }
  return {
    ...NEW_VIEW,
    changeFilter: (change) => {
      stopReading()
      set({ filter: { ...get().filter, ...change }, readProblem: null, asked: null })
      onFilter()
    },
    changeOrder: (order) => {
      stopReading()
      set({ order, readProblem: null })
    },
    stopReading,
    readMissing: async () => {
      const mine = ++turn
      const ids = shownOf(get()).missing.map(({ id }) => id)
      set({ readProblem: null })
      for (const [done, id] of ids.entries()) {
        set({ reading: { done, all: ids.length } })
        const { stop, publishedOn, durationSeconds } = await grabmux
          .readListVideo({ id })
          .catch(() => ({ stop: null, publishedOn: null, durationSeconds: null }))
        if (mine !== turn) return
        if (stop) return set({ reading: null, readProblem: stop })
        const entries = get().entries.map((entry) =>
          entry.id === id
            ? {
                ...entry,
                publishedOn: publishedOn ?? entry.publishedOn,
                durationSeconds: durationSeconds ?? entry.durationSeconds,
              }
            : entry,
        )
        set({ entries, wasRead: new Set([...get().wasRead, id]) })
        onFilter()
      }
      set({ reading: null })
    },
  }
}

const PERIODS: { value: Period; label: string }[] = [
  { value: 'any', label: 'Any date' },
  { value: 'week', label: 'Last 7 days' },
  { value: 'month', label: 'Last 30 days' },
  { value: 'year', label: 'Last 12 months' },
]
/** The years are those of the videos. */
export const periodChoices = (entries: ListEntry[], { period }: ListFilter) => {
  const years = new Set<Period>(yearsOf(entries))
  if (/^\d/.test(period)) years.add(period)
  return [...PERIODS, ...[...years].map((value) => ({ value, label: `In ${value}` }))]
}

type Orders = { value: ListOrder; label: string }[]
/** For lists that have the newest first by themselves. */
const BY_DATE: Orders = [
  { value: 'list', label: 'Newest first' },
  { value: 'reverse', label: 'Oldest first' },
]
const inOrderOf = (kind: ListLink['kind']): Orders => [
  { value: 'list', label: `Order of the ${kind}` },
  { value: 'reverse', label: 'Last ones first' },
  { value: 'newest', label: 'Newest first' },
]
export const ORDERS: Record<ListLink['kind'], Orders> = {
  playlist: inOrderOf('playlist'),
  channel: BY_DATE,
  profile: BY_DATE,
  collection: inOrderOf('collection'),
}

/** The words about the filter and the order. */
export function viewTexts(view: Viewed & Pick<ListView, 'reading'>, site: Site = 'youtube') {
  const { filter, order, reading, wasRead, entries } = view
  const { videos, missing } = shownOf(view)
  const count = videos.filter(({ entry }) => !entry.problem).length
  const byDate = filter.period !== 'any' || order === 'newest'
  const facts = [byDate && 'date', needsLength(filter) && 'length'].filter(Boolean).join(' or the ')
  const silent = isFiltered(filter)
    ? entries.filter(
        (entry) => wasRead.has(entry.id) && filterFor(filter, Date.now())(entry) === undefined,
      )
    : []
  const isRough =
    byDate &&
    videos.some(
      ({ entry: { id, publishedOn } }) =>
        publishedOn &&
        siteOf(id) === 'youtube' &&
        !wasRead.has(id) &&
        isRoughDay(publishedOn, Date.now()),
    )
  return {
    canClear: Object.entries(NO_FILTER).some(
      ([name, value]) => filter[name as keyof ListFilter] !== value,
    ),
    matching: isFiltered(filter)
      ? `${countVideos(count, site)} ${count === 1 ? 'matches' : 'match'}`
      : null,
    /** Asked before anything is read, because it takes a while. */
    missing:
      missing.length > 0 && !reading
        ? {
            text: `The list does not tell the ${facts} of ${countVideos(missing.length, site)}. They have to be read first, one after the other, which takes a few seconds each.`,
            button: `Read ${countVideos(missing.length, site)}`,
          }
        : null,
    shortestProblem: lengthProblem(filter.shortest),
    longestProblem: lengthProblem(filter.longest),
    reading: reading && `${reading.done} of ${countVideos(reading.all, site)} read...`,
    notes: [
      silent.length > 0 &&
        `Left out, because the site does not tell the ${facts}: ${countVideos(silent.length, site)}.`,
      isRough && 'YouTube tells older dates only roughly in lists. They can be up to a year off.',
    ].filter((note) => note !== false),
  }
}
