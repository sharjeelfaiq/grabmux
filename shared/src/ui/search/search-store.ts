import '@shared/ui/common/grabmux'
import type { ListEntry, SearchReply } from '@shared/api'
import type { Failure } from '@shared/facts/problems/failures'
import { formatDuration } from '@shared/common/format-duration'
import { readListLink } from '@shared/facts/lists/list-link'
import { wordsIn } from '@shared/facts/search/search'
import { linkTo, MAX_LINKS } from '@shared/facts/sites/video-link'
import { create } from 'zustand'
import { useHistoryStore } from '@shared/ui/saved/history-store'
import { canBeSaved } from '@shared/ui/lists/list-store'
import { listProblem } from '@shared/ui/lists/list-texts'
import { useSavedMark } from '@shared/ui/saved/saved-before'
import { useVideoStore } from '@shared/ui/video/video-store'

interface SearchStore {
  /** Null while nothing was searched for. They are forgotten when the panel closes. */
  words: string | null
  results: ListEntry[]
  ticked: ReadonlySet<string>
  isSearching: boolean
  /** Nothing comes after the results. */
  isComplete: boolean
  failure: Failure | null
  /** The address of the result that the user looks at. */
  opened: string | null
  start: (words: string) => Promise<void>
  /** Asks for the next results, or once more after a failure. */
  more: () => Promise<void>
  tick: (id: string, isWanted: boolean) => void
  /** Opens a result like a pasted link. */
  open: (entry: ListEntry) => void
  back: () => void
}

const NOTHING = {
  words: null,
  results: [],
  ticked: new Set<string>(),
  isSearching: false,
  isComplete: false,
  failure: null,
  opened: null,
}

export const useSearchStore = create<SearchStore>((set, get) => {
  /** Only the answer to the newest question may be shown. */
  let newest = 0
  // The panel was closed, or something else was opened.
  useVideoStore.subscribe(({ state, link }) => {
    const { words, opened, isSearching } = get()
    if (words === null || state.status === 'search' || link === opened) return
    newest++
    set(NOTHING)
    if (isSearching) void grabmux.stopSearch().catch(() => undefined)
  })
  return {
    ...NOTHING,
    start: async (words) => {
      useVideoStore.getState().showSearch(words)
      set({ ...NOTHING, words })
      // Results that were saved before are marked.
      void useHistoryStore.getState().load()
      await get().more()
    },
    more: async () => {
      const { words, results: before } = get()
      if (words === null) return
      const turn = ++newest
      set({ isSearching: true, failure: null })
      const reply = await grabmux
        .search({ words, from: before.length })
        .catch((): SearchReply => ({ status: 'failed', failure: { kind: 'unknown', log: null } }))
      if (turn !== newest) return
      set({ isSearching: false })
      if (reply.status === 'failed') set({ failure: reply.failure })
      if (reply.status !== 'ok') return
      const { entries } = reply
      // YouTube can tell the same video again further down.
      const known = new Set(before.map(({ id }) => id))
      const added = entries.filter(({ id }) => !known.has(id) && known.add(id))
      set({ results: [...before, ...added], isComplete: added.length === 0 })
    },
    tick: (id, isWanted) => {
      const ticked = new Set(get().ticked)
      if (isWanted) ticked.add(id)
      else ticked.delete(id)
      set({ ticked })
    },
    open: ({ id, list }) => {
      const link = list ?? linkTo(id)
      set({ opened: link })
      useVideoStore.getState().changeLink(link, true)
    },
    back: () => {
      const { words } = get()
      if (words === null) return
      // The words come back into the field, and count as the opened address until the results are there.
      set({ opened: words })
      useVideoStore.getState().showSearch(words)
      set({ opened: null })
    },
  }
})

/** For the field: starts a search for the words in it. Null while it holds a link or nothing. */
export function useSearchOffer(): (() => void) | null {
  const words = wordsIn(useVideoStore((state) => state.link))
  const start = useSearchStore((state) => state.start)
  return words ? () => void start(words) : null
}
export const SEARCH_NOTE = 'Your words go to YouTube only when you press Search YouTube.'

/** Goes back from an opened result. Null when nothing was searched for. */
export function useBackToResults(): (() => void) | null {
  const link = useVideoStore((state) => state.link)
  const { opened, back } = useSearchStore()
  return opened !== null && opened === link ? back : null
}

/** What the panel says about the results. */
export function useSearchTexts() {
  const { results, ticked, isSearching, isComplete, failure } = useSearchStore()
  const wanted = results.filter((entry) => ticked.has(entry.id) && canBeSaved(entry))
  return {
    /** For the queue, in the order of the results. */
    links: wanted.slice(0, MAX_LINKS).map(({ id }) => linkTo(id)),
    status: isSearching ? 'Searching YouTube...' : null,
    canAskMore: !isSearching && !isComplete && !failure,
    end: !isComplete
      ? null
      : results.length > 0
        ? 'YouTube has no more results.'
        : 'YouTube found nothing for these words.',
  }
}

/** The line below the title of a result. */
export function useResultFacts({ id, list, problem, channel, durationSeconds }: ListEntry): string {
  const mark = useSavedMark(id)
  const kind = list && (readListLink(list)?.kind === 'channel' ? 'Channel' : 'Playlist')
  return [
    kind ?? (problem && listProblem(problem)),
    kind === 'Channel' ? null : channel,
    durationSeconds !== null && formatDuration(durationSeconds),
    mark,
  ]
    .filter(Boolean)
    .join(', ')
}
