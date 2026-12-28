import '@shared/ui/common/grabmux'
import type { KeptList, ListEntry, ListPart, ListReply } from '@shared/api'
import { isByDate, readListLink, tabIn, type ListLink } from '@shared/facts/lists/list-link'
import { ONLY_SOUND } from '@shared/facts/video/quality'
import { isMusic, siteOf } from '@shared/facts/sites/sites'
import { create } from 'zustand'
import {
  chosenIn,
  createChoices,
  startingChoices,
  toChoices,
  usualSubtitlesIn,
  type Choices,
} from '@shared/ui/video/choices'
import { useHistoryStore } from '@shared/ui/saved/history-store'
import { useQueueStore } from '@shared/ui/queue/queue-store'
import { wasSaved } from '@shared/ui/saved/saved-before'
import { createView, NEW_VIEW, shownOf, type ListView } from './list-view'
import { readPlaces, type Places } from './ticked-range'

/** More than this is asked once more, because it can take many hours. */
const MANY = 100
/** So many of a channel have a tick at first. */
const NEWEST = 10

type Facts = Pick<Extract<ListReply, { status: 'ok' }>, 'title' | 'owner' | 'count' | 'isAlbum'>

export interface ListStore extends Choices, ListView {
  of: ListLink['kind']
  /** Its address, as short as possible. */
  link: string
  /** Only the new videos of a list that the user keeps are shown. */
  kept: KeptList | null
  /** It has playlists in place of videos, and one of them can be opened. */
  hasPlaylists: boolean
  /** Its site has no pictures to choose. */
  isOnlySound: boolean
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
  open: (link: string, kept?: KeptList) => Promise<boolean>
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
  link: '',
  kept: null,
  hasPlaylists: false,
  isOnlySound: false,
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

export const canBeSaved = ({ problem, list }: ListEntry) => !problem && !list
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
    open: async (link, kept) => {
      const turn = ++newest
      const list = readListLink(link)
      const of = list?.kind ?? 'playlist'
      places = all
      most = isByDate(of) && !kept ? NEWEST : Infinity
      onlyNew = true
      isByHand = false
      get().stopReading()
      const hasPlaylists = list !== undefined && tabIn(list) === 'playlists'
      const isOnlySound = isMusic(siteOf(list?.id ?? ''))
      const about = { of, hasPlaylists, isOnlySound, link: list?.url ?? link, kept: kept ?? null }
      const usual = startingChoices(null, isOnlySound ? { sound: ONLY_SOUND } : {})
      const { languages, embedSubtitles, subtitleFormat } = usual
      const subtitles = { languages, embed: embedSubtitles ?? false, format: subtitleFormat }
      const start = kept ? toChoices({ quality: kept.quality, subtitles }) : usual
      set({ ...NOTHING, ...about, ...start })
      const [reply] = await Promise.all([
        (kept ? grabmux.showNew({ id: kept.id }) : grabmux.openList({ link })).catch(
          (): ListReply => ({ status: 'failed', failure: { kind: 'unknown', log: null } }),
        ),
        // Files may have been moved, and what was saved before gets no tick.
        useHistoryStore.getState().load(),
      ])
      if (turn !== newest || reply.status === 'replaced') return true
      if (reply.status === 'no-tab') return false
      if (reply.status !== 'ok') {
        set({ refusal: reply })
        return true
      }
      const { title, owner, count, isAlbum } = reply
      set({ facts: { title, owner, count, isAlbum } })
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
      const { facts, isNumbered, asked, kept } = get()
      const wanted = wantedOf(get())
      if (wanted.length > MANY && asked?.start !== start) return set({ asked: { start } })
      const videos = wanted.map(({ id, title, place }) => ({
        id,
        title: (title ?? id).slice(0, 500),
        place,
      }))
      const choice = chosenIn(get())
      const { quality } = choice
      const subtitles = usualSubtitlesIn(choice)
      const name = (kept?.folder ?? facts?.title ?? '').slice(0, 500)
      const list = { name, quality, subtitles, isNumbered, isAlbum: facts?.isAlbum, start, videos }
      await useQueueStore.getState().addList({ ...list, ...(kept && { keptId: kept.id }) })
    },
  }
})

/** Each video with a tick once, because a list can have the same one twice. Hidden ones do not count. */
export function wantedOf(
  list: Pick<ListStore, 'entries' | 'ticked' | 'filter' | 'order' | 'wasRead'>,
) {
  const first = new Map<string, ListEntry & { place: number }>()
  for (const { entry, place } of shownOf(list).videos) {
    if (list.ticked.has(entry.id) && !first.has(entry.id)) first.set(entry.id, { ...entry, place })
  }
  return [...first.values()]
}
