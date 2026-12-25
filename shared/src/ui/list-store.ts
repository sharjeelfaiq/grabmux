import './grabmux'
import { MAX_FROM_LIST, type ListEntry, type ListPart, type ListReply } from '@shared/api'
import { countVideos } from '@shared/count-videos'
import type { FailureKind } from '@shared/failures'
import { formatBytes } from '@shared/format-bytes'
import type { ListOrder } from '@shared/list-filter'
import { readListLink, tabIn, type ListLink } from '@shared/list-link'
import { roughSize } from '@shared/list-size'
import type { QualityChoice } from '@shared/quality'
import { create } from 'zustand'
import { useAppStore } from './app-store'
import { chosenIn, createChoices, toChoices, type Choices } from './choices'
import { useHistoryStore } from './history-store'
import { useQueueStore } from './queue-store'
import { useSavedNames, wasSaved } from './saved-before'
import { createView, NEW_VIEW, shownOf, viewTexts, type ListView } from './list-view'
import { readPlaces, type Places } from './ticked-range'

/** More than this is asked once more, because it can take many hours. */
const MANY = 100
/** So many of a channel have a tick at first. */
const NEWEST = 10

type Facts = Pick<Extract<ListReply, { status: 'ok' }>, 'title' | 'owner' | 'count'>

interface ListStore extends Choices, ListView {
  of: ListLink['kind']
  /** It has playlists in place of videos, and one of them can be opened. */
  hasPlaylists: boolean
  /** Null while nothing is known about it. */
  facts: Facts | null
  /** Why it is not shown. */
  refusal: Extract<ListReply, { status: 'rejected' | 'failed' }> | null
  entries: ListEntry[]
  isComplete: boolean
  isCutOff: boolean
  /** The names of the videos that the user wants. At first all, or the newest of a channel. */
  ticked: ReadonlySet<string>
  /** The files get the place in the list before their names. */
  isNumbered: boolean
  number: (isNumbered: boolean) => void
  /** False when a channel does not have this part. */
  open: (link: string) => Promise<boolean>
  close: () => void
  tick: (id: string, isWanted: boolean) => void
  tickAll: (isWanted: boolean) => void
  /** All that were not saved before. This is how a playlist opens. */
  tickNew: () => void
  /** The newest ones of a channel that can be saved. */
  tickFirst: (count: number) => void
  /** Only these places of the list. False when the words name none. */
  tickPlaces: (text: string) => boolean
  /** What the user pressed for very many videos, until it is confirmed. */
  asked: { start: boolean } | null
  forgetAsked: () => void
  /**
   * Puts those with a tick into the queue as one group, and saves them at once if wanted. Very many
   * have to be confirmed, which is the same call once more.
   */
  save: (start: boolean) => Promise<void>
}

const NOTHING = {
  of: 'playlist' as const,
  hasPlaylists: false,
  asked: null,
  facts: null,
  refusal: null,
  entries: [],
  isComplete: false,
  isCutOff: false,
  ticked: new Set<string>(),
  isNumbered: false,
  ...NEW_VIEW,
}
const all: Places = () => true
const none: Places = () => false

const canBeSaved = ({ problem, playlist }: ListEntry) => !problem && !playlist
const isNew = ({ id }: ListEntry) => !wasSaved(id)

export const useListStore = create<ListStore>((set, get) => {
  // Only the list that was opened last may be shown.
  let newest = 0
  /** Which videos get a tick, also those that are read later. */
  let places = all
  /** Only so many of them, the first ones of the list. */
  let most = Infinity
  /** Those that were saved before get none. */
  let onlyNew = true
  /** The user has ticked or unticked single ones since then. */
  let isByHand = false

  const add = ({ entries: more, isComplete, isCutOff }: ListPart) => {
    const { entries, ticked } = get()
    const wanted = more.filter(
      (entry, index) =>
        canBeSaved(entry) && places(entries.length + index + 1) && (!onlyNew || isNew(entry)),
    )
    set({ entries: [...entries, ...more], isComplete, isCutOff })
    if (most === Infinity) set({ ticked: new Set([...ticked, ...wanted.map(({ id }) => id)]) })
    else tickFirstOnes()
  }
  /** The first ones in the list's own order, whatever order is shown. */
  const tickFirstOnes = () => {
    if (most === Infinity || isByHand) return
    const { videos } = shownOf({ ...get(), order: 'list' })
    const wanted = videos.filter(({ entry }) => canBeSaved(entry)).slice(0, most)
    set({ ticked: new Set(wanted.flatMap(({ entry }) => (isNew(entry) ? entry.id : []))) })
  }
  const tickOnly = (wanted: Places, isOnlyNew = false) => {
    places = wanted
    onlyNew = isOnlyNew
    most = Infinity
    const { videos, missing } = shownOf(get())
    const ticked = videos.filter(
      ({ entry, place }) => canBeSaved(entry) && wanted(place) && (!isOnlyNew || isNew(entry)),
    )
    // All means also those that turn out to match when they are read.
    const later = wanted === all ? missing : []
    const ids = [...ticked.map(({ entry }) => entry), ...later].map(({ id }) => id)
    set({ ticked: new Set(ids), asked: null })
  }

  return {
    ...createChoices(set, get),
    ...NOTHING,
    ...createView(set, get, tickFirstOnes),
    number: (isNumbered) => set({ isNumbered }),
    open: async (link) => {
      const turn = ++newest
      const list = readListLink(link)
      const of = list?.kind ?? 'playlist'
      places = all
      most = of === 'channel' ? NEWEST : Infinity
      onlyNew = true
      isByHand = false
      get().stopReading()
      const usual = useAppStore.getState().settings?.defaultQuality
      const hasPlaylists = list !== undefined && tabIn(list) === 'playlists'
      set({ ...NOTHING, of, hasPlaylists, ...(usual && toChoices({ quality: usual })) })
      const [reply] = await Promise.all([
        grabmux
          .openList({ link })
          .catch((): ListReply => ({ status: 'failed', failure: { kind: 'unknown', log: null } })),
        // Files may have been moved, and what was saved before gets no tick.
        useHistoryStore.getState().load(),
      ])
      if (turn !== newest || reply.status === 'replaced') return true
      if (reply.status === 'no-tab') return false
      if (reply.status !== 'ok') {
        set({ refusal: reply })
        return true
      }
      const { title, owner, count } = reply
      set({ facts: { title, owner, count } })
      add(reply)
      while (!get().isComplete) {
        const part = await grabmux
          .moreOfList({ from: get().entries.length })
          .catch(() => ({ entries: [], isComplete: true, isCutOff: true }))
        if (turn !== newest) return true
        add(part)
      }
      return true
    },
    close: () => {
      newest++
      get().stopReading()
      set(NOTHING)
      void grabmux.closeList().catch(() => undefined)
    },
    tick: (id, isWanted) => {
      isByHand = true
      const ticked = new Set(get().ticked)
      if (isWanted) ticked.add(id)
      else ticked.delete(id)
      set({ ticked })
    },
    tickNew: () => tickOnly(all, true),
    tickAll: (isWanted) => tickOnly(isWanted ? all : none),
    tickFirst: (count) => {
      places = all
      most = count
      isByHand = false
      set({ asked: null })
      tickFirstOnes()
    },
    tickPlaces: (text) => {
      const wanted = readPlaces(text)
      if (wanted) tickOnly(wanted)
      return wanted !== undefined
    },
    asked: null,
    forgetAsked: () => set({ asked: null }),
    save: async (start) => {
      const { facts, isNumbered, asked } = get()
      const wanted = wantedOf(get())
      if (wanted.length > MANY && asked?.start !== start) return set({ asked: { start } })
      const videos = wanted.map(({ id, title, place }) => ({
        id,
        title: (title ?? id).slice(0, 500),
        place,
      }))
      const name = (facts?.title ?? '').slice(0, 500)
      const { quality } = chosenIn(get())
      await useQueueStore.getState().addList({ name, quality, isNumbered, start, videos })
    },
  }
})

/** Each video with a tick once, because a list can have the same one twice. Hidden ones do not count. */
function wantedOf(list: Pick<ListStore, 'entries' | 'ticked' | 'filter' | 'order' | 'wasRead'>) {
  const first = new Map<string, ListEntry & { place: number }>()
  for (const { entry, place } of shownOf(list).videos) {
    if (list.ticked.has(entry.id) && !first.has(entry.id)) first.set(entry.id, { ...entry, place })
  }
  return [...first.values()]
}

const PROBLEMS: Partial<Record<FailureKind, string>> = {
  private: 'Private',
  removed: 'Removed',
  'members-only': 'For members of the channel',
  live: 'Live now',
  upcoming: 'Not started yet',
}
/** Why a video of a list has no tick. */
export const listProblem = (kind: FailureKind): string => PROBLEMS[kind] ?? 'Private or removed'

/** The words around the list, and what the button does. */
export function useListTexts() {
  const list = useListStore()
  const { facts, entries, isComplete, isCutOff, of, hasPlaylists } = list
  const count = isComplete ? entries.length : (facts?.count ?? entries.length)
  const wanted = wantedOf(list)
  const isTooMany = wanted.length > MAX_FROM_LIST
  const known = useSavedNames()
  const savedBefore = shownOf(list).videos.filter(
    ({ entry }) => canBeSaved(entry) && known.has(entry.id),
  ).length
  const size = wanted.length > 0 ? sizeOf(bytesOf(list), list.quality) : null
  const countAll = hasPlaylists ? countPlaylists : countVideos
  return {
    facts: [facts?.owner, isComplete || facts?.count ? countAll(count) : null]
      .filter(Boolean)
      .join(', '),
    /** Null when everything is there. */
    progress: isComplete ? null : `${countAll(entries.length)} so far...`,
    problem: isCutOff
      ? `The rest of this ${of} could not be read. Open it again to try once more.`
      : isTooMany
        ? `Up to ${MAX_FROM_LIST} videos can be added together. Choose fewer.`
        : null,
    count: countVideos(wanted.length),
    canAdd: wanted.length > 0 && !isTooMany,
    size,
    empty: entries.length > 0 ? 'No video matches.' : `This ${of} has no videos.`,
    folder: `The files get a folder with the name of the ${of}.`,
    order: NUMBERED[of === 'channel' && list.order === 'list' ? 'newest' : list.order](of),
    videos: shownOf(list).videos,
    /** Null when none of them was saved before. */
    savedBefore: savedBefore > 0 ? `Saved before: ${countVideos(savedBefore)}` : null,
    view: viewTexts(list),
    /** Before very many videos are saved. */
    question: list.asked && `${countVideos(wanted.length)} can take many hours. ${size} Go on?`,
  }
}

const NUMBERED: Record<ListOrder, (of: ListLink['kind']) => string> = {
  list: () => 'Number the files in the order of the playlist',
  reverse: (of) =>
    `Number the files, the ${of === 'channel' ? 'oldest' : 'last of the playlist'} first`,
  newest: () => 'Number the files, the newest first',
}
const countPlaylists = (count: number) => `${count} ${count === 1 ? 'playlist' : 'playlists'}`

/** What those with a tick take up together, as far as the list tells. */
export const bytesOf = (list: ListStore): number | null =>
  roughSize(
    wantedOf(list).map(({ durationSeconds }) => durationSeconds),
    list.quality,
  )

function sizeOf(bytes: number | null, { kind }: QualityChoice): string {
  if (bytes === null) return 'The size is not known before the videos are read.'
  const size = `Roughly ${formatBytes(bytes)}`
  return kind === 'best' ? `${size}, or much more if the videos are in 4K.` : `${size}.`
}
