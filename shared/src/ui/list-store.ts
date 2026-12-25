import './grabmux'
import { MAX_FROM_LIST, type ListEntry, type ListPart, type ListReply } from '@shared/api'
import { countVideos } from '@shared/count-videos'
import type { FailureKind } from '@shared/failures'
import { formatBytes } from '@shared/format-bytes'
import { roughSize } from '@shared/list-size'
import type { QualityChoice } from '@shared/quality'
import { create } from 'zustand'
import { useAppStore } from './app-store'
import { chosenIn, createChoices, toChoices, type Choices } from './choices'
import { useQueueStore } from './queue-store'
import { readPlaces, type Places } from './ticked-range'

type Facts = Pick<Extract<ListReply, { status: 'ok' }>, 'title' | 'owner' | 'count'>

interface ListStore extends Choices {
  /** Null while nothing is known about it. */
  facts: Facts | null
  /** Why it is not shown. */
  refusal: Extract<ListReply, { status: 'rejected' | 'failed' }> | null
  entries: ListEntry[]
  isComplete: boolean
  isCutOff: boolean
  /** The names of the videos that the user wants. At first, all that can be saved. */
  ticked: ReadonlySet<string>
  /** The files get the place in the list before their names. */
  isNumbered: boolean
  number: (isNumbered: boolean) => void
  open: (link: string) => Promise<void>
  close: () => void
  tick: (id: string, isWanted: boolean) => void
  tickAll: (isWanted: boolean) => void
  /** Only these places of the list. False when the words name none. */
  tickPlaces: (text: string) => boolean
  /** Puts those with a tick into the queue as one group, and saves them at once if asked. */
  save: (start: boolean) => Promise<void>
}

const NOTHING = {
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
  entries.filter(({ problem }, index) => !problem && places(before + index + 1)).map(({ id }) => id)

export const useListStore = create<ListStore>((set, get) => {
  // Only the list that was opened last may be shown.
  let newest = 0
  /** Which videos get a tick, also those that are read later. */
  let places = all

  const add = ({ entries: more, isComplete, isCutOff }: ListPart) => {
    const { entries, ticked } = get()
    set({
      entries: [...entries, ...more],
      ticked: new Set([...ticked, ...wantedIn(more, places, entries.length)]),
      isComplete,
      isCutOff,
    })
  }
  const tickOnly = (wanted: Places) => {
    places = wanted
    set({ ticked: new Set(wantedIn(get().entries, wanted)) })
  }

  return {
    ...createChoices(set, get),
    ...NOTHING,
    number: (isNumbered) => set({ isNumbered }),
    open: async (link) => {
      const turn = ++newest
      places = all
      const usual = useAppStore.getState().settings?.defaultQuality
      set({ ...NOTHING, ...(usual && toChoices({ quality: usual })) })
      const reply = await grabmux
        .openList({ link })
        .catch((): ListReply => ({ status: 'failed', failure: { kind: 'unknown', log: null } }))
      if (turn !== newest || reply.status === 'replaced') return
      if (reply.status !== 'ok') return set({ refusal: reply })
      const { title, owner, count } = reply
      set({ facts: { title, owner, count } })
      add(reply)
      while (!get().isComplete) {
        const part = await grabmux
          .moreOfList({ from: get().entries.length })
          .catch(() => ({ entries: [], isComplete: true, isCutOff: true }))
        if (turn !== newest) return
        add(part)
      }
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
    tickPlaces: (text) => {
      const wanted = readPlaces(text)
      if (wanted) tickOnly(wanted)
      return wanted !== undefined
    },
    save: async (start) => {
      const { facts, isNumbered } = get()
      const videos = wantedOf(get()).map(({ id, title, place }) => ({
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
  const { facts, entries, isComplete, isCutOff } = list
  const count = isComplete ? entries.length : (facts?.count ?? entries.length)
  const wanted = wantedOf(list)
  const isTooMany = wanted.length > MAX_FROM_LIST
  return {
    facts: [facts?.owner, isComplete || facts?.count ? countVideos(count) : null]
      .filter(Boolean)
      .join(', '),
    /** Null when everything is there. */
    progress: isComplete ? null : `${entries.length} videos so far...`,
    problem: isCutOff
      ? 'The rest of this playlist could not be read. Open it again to try once more.'
      : isTooMany
        ? `Up to ${MAX_FROM_LIST} videos can be added together. Choose fewer.`
        : null,
    count: countVideos(wanted.length),
    canAdd: wanted.length > 0 && !isTooMany,
    size: wanted.length > 0 ? sizeOf(bytesOf(list), list.quality) : null,
  }
}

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
