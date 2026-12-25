import './grabmux'
import { MAX_FROM_LIST, type ListEntry, type ListPart, type ListReply } from '@shared/api'
import { countVideos } from '@shared/count-videos'
import type { FailureKind } from '@shared/failures'
import { formatBytes } from '@shared/format-bytes'
import { readListLink, tabIn, type ListLink } from '@shared/list-link'
import { roughSize } from '@shared/list-size'
import type { QualityChoice } from '@shared/quality'
import { create } from 'zustand'
import { useAppStore } from './app-store'
import { chosenIn, createChoices, toChoices, type Choices } from './choices'
import { useQueueStore } from './queue-store'
import { readPlaces, type Places } from './ticked-range'

/** More than this is asked once more, because it can take many hours. */
const MANY = 100
/** So many of a channel have a tick at first. */
const NEWEST = 10

type Facts = Pick<Extract<ListReply, { status: 'ok' }>, 'title' | 'owner' | 'count'>

interface ListStore extends Choices {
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
  /** The first ones that can be saved, which are the newest of a channel. */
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
}
const all: Places = () => true
const none: Places = () => false

const wantedIn = (entries: readonly ListEntry[], places: Places, before = 0) =>
  entries
    .filter(({ problem, playlist }, index) => !problem && !playlist && places(before + index + 1))
    .map(({ id }) => id)

export const useListStore = create<ListStore>((set, get) => {
  // Only the list that was opened last may be shown.
  let newest = 0
  /** Which videos get a tick, also those that are read later. */
  let places = all
  /** How many more of those get one. */
  let room = Infinity

  const add = ({ entries: more, isComplete, isCutOff }: ListPart) => {
    const { entries, ticked } = get()
    const wanted = wantedIn(more, places, entries.length).slice(0, room)
    room -= wanted.length
    set({
      entries: [...entries, ...more],
      ticked: new Set([...ticked, ...wanted]),
      isComplete,
      isCutOff,
    })
  }
  const tickOnly = (wanted: Places, most = Infinity) => {
    places = wanted
    const ticked = wantedIn(get().entries, wanted).slice(0, most)
    room = most - ticked.length
    set({ ticked: new Set(ticked), asked: null })
  }

  return {
    ...createChoices(set, get),
    ...NOTHING,
    number: (isNumbered) => set({ isNumbered }),
    open: async (link) => {
      const turn = ++newest
      const list = readListLink(link)
      const of = list?.kind ?? 'playlist'
      places = all
      room = of === 'channel' ? NEWEST : Infinity
      const usual = useAppStore.getState().settings?.defaultQuality
      const hasPlaylists = list !== undefined && tabIn(list) === 'playlists'
      set({ ...NOTHING, of, hasPlaylists, ...(usual && toChoices({ quality: usual })) })
      const reply = await grabmux
        .openList({ link })
        .catch((): ListReply => ({ status: 'failed', failure: { kind: 'unknown', log: null } }))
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
      set(NOTHING)
      void grabmux.closeList().catch(() => undefined)
    },
    tick: (id, isWanted) => {
      const ticked = new Set(get().ticked)
      if (isWanted) ticked.add(id)
      else ticked.delete(id)
      set({ ticked })
    },
    tickAll: (isWanted) => tickOnly(isWanted ? all : none),
    tickFirst: (count) => tickOnly(all, count),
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

/** Each video with a tick once, because a list can have the same one twice. */
function wantedOf({ entries, ticked }: Pick<ListStore, 'entries' | 'ticked'>) {
  const first = new Map<string, ListEntry & { place: number }>()
  entries.forEach((entry, index) => {
    if (ticked.has(entry.id) && !first.has(entry.id)) {
      first.set(entry.id, { ...entry, place: index + 1 })
    }
  })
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
    empty: `This ${of} has no videos.`,
    folder: `The files get a folder with the name of the ${of}.`,
    order:
      of === 'channel'
        ? 'Number the files, the newest first'
        : 'Number the files in the order of the playlist',
    /** Before very many videos are saved. */
    question: list.asked && `${countVideos(wanted.length)} can take many hours. ${size} Go on?`,
  }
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
