import { create } from 'zustand'
import { useAppStore } from './app-store'
import { useHistoryStore } from './history-store'
import { historyEntries, kindOf, type SavedVideo } from './history-view'

/** One file that can be watched. A video that was split has several. */
export interface Watched {
  key: string
  item: SavedVideo
  /** The number of the file, if the video was split. */
  index: number
  title: string
  file: string
}

export const SPEEDS = [
  { value: 0.5, label: '0.5x' },
  { value: 1, label: '1x' },
  { value: 1.5, label: '1.5x' },
  { value: 2, label: '2x' },
] as const
/** While an edge of the picture is held. */
export const FAST = 2

export const AFTER = [
  { value: 'repeat', label: 'Repeat' },
  { value: 'next', label: 'Next video' },
  { value: 'stop', label: 'Stop' },
] as const
type After = (typeof AFTER)[number]['value']

interface WatchStore {
  /** What can be watched, in the order of the page Saved. Null when the page is not open. */
  list: Watched[] | null
  at: number
  /** From where the present one came: from below, from above, or it is the first. */
  way: 'next' | 'before' | null
  isPaused: boolean
  isMuted: boolean
  speed: number
  /** An edge is held. */
  isFast: boolean
  /** Only the video is in view. */
  isBare: boolean
  areOptionsOpen: boolean
  after: After
  /** Where the player has to go. A new one each time, also to the same place. */
  goTo: { seconds: number } | null
  /** What was left out, and why. */
  note: string | null
  /** From the beginning, or from this second. */
  open: (item: SavedVideo, seconds?: number) => void
  /** Goes on from this second. */
  jump: (seconds: number) => void
  close: () => void
  /** Goes to another one. There is none before the first and after the last. */
  show: (at: number) => void
  change: (change: Partial<Pick<WatchStore, Changeable>>) => void
  /** Opens the file or its folder in another app. */
  openElsewhere: (action: 'open' | 'show') => Promise<void>
  /** The end was reached. */
  end: () => void
  /** The file is not there, or this device cannot play it. */
  fail: () => Promise<void>
}
type Changeable =
  'isPaused' | 'isMuted' | 'speed' | 'isFast' | 'isBare' | 'areOptionsOpen' | 'after' | 'note'

const START = {
  list: null,
  at: 0,
  way: null,
  isPaused: false,
  isMuted: false,
  speed: 1,
  isFast: false,
  isBare: false,
  areOptionsOpen: false,
  after: 'repeat',
  goTo: null,
  note: null,
} as const

/** Files that are gone, and everything without a picture that moves, are left out. */
const filesOf = (item: SavedVideo): Watched[] =>
  kindOf(item) !== 'video'
    ? []
    : (item.files ?? [item]).flatMap(({ title, file, bytes }, index) =>
        bytes === null ? [] : { key: `${item.id}-${index}`, item, index, title, file },
      )

export const canWatch = (item: SavedVideo): boolean => filesOf(item).length > 0

export const useWatchStore = create<WatchStore>((set, get) => {
  /** The one that the user has pressed, until they go on to another. */
  let asked: string | null = null

  const leaveOut = (isGone: (one: Watched) => boolean) => {
    const { list, at, way } = get()
    if (!list?.some(isGone)) return
    const left = list.filter((one) => !isGone(one))
    if (left.length === 0) return get().close()
    const now = list[at]!
    const before = list.slice(0, at).filter((one) => !isGone(one)).length
    const next = isGone(now) && way === 'before' ? before - 1 : before
    set({
      list: left,
      at: Math.min(Math.max(next, 0), left.length - 1),
      ...(isGone(now) && { goTo: null, isPaused: false, isFast: false, areOptionsOpen: false }),
    })
  }

  // Every way that leads away from the page ends it.
  useAppStore.subscribe(({ page }) => {
    if (page !== 'watch' && get().list) set(START)
  })
  // The user may delete one while watching.
  useHistoryStore.subscribe(({ items }, before) => {
    if (!get().list || items === before.items) return
    const there = new Set(items?.flatMap(filesOf).map(({ key }) => key))
    leaveOut(({ key }) => !there.has(key))
  })

  return {
    ...START,
    open: (item, seconds) => {
      const { items, view } = useHistoryStore.getState()
      const list = historyEntries(items ?? [], [], 'video', view).flatMap((entry) =>
        entry.kind === 'saved' ? filesOf(entry.item) : [],
      )
      // It may be shown somewhere else than in this list.
      const isListed = list.some((one) => one.item.id === item.id)
      const all = isListed ? list : [...filesOf(item), ...list]
      const at = all.findIndex((one) => one.item.id === item.id)
      if (at === -1) return
      asked = all[at]!.key
      set({ ...START, list: all, at, goTo: seconds === undefined ? null : { seconds } })
      useAppStore.getState().openPage('watch')
    },
    jump: (seconds) => set({ goTo: { seconds }, isPaused: false, note: null }),
    close: () => useAppStore.getState().openPage('home'),
    show: (wanted) => {
      const { list, at } = get()
      if (!list || wanted === at || wanted < 0 || wanted >= list.length) return
      asked = null
      const way = wanted > at ? 'next' : 'before'
      set({ at: wanted, way, goTo: null, isPaused: false, isFast: false })
      set({ areOptionsOpen: false, note: null })
    },
    change: (change) => set(change),
    openElsewhere: async (action) => {
      const one = get().list?.[get().at]
      if (!one) return
      set({ isPaused: true })
      await useHistoryStore.getState().open(one.item, action, one.item.files && one.index)
      const { problem } = useHistoryStore.getState()
      if (problem && get().list) set({ note: problem })
    },
    end: () => {
      const { list, at, after, show } = get()
      if (after === 'next' && list && at < list.length - 1) show(at + 1)
      else if (after !== 'repeat') set({ isPaused: true })
    },
    fail: async () => {
      const one = get().list?.[get().at]
      if (!one) return
      const { open, load } = useHistoryStore.getState()
      if (one.key === asked) {
        // Another app may know how to play what the user has pressed. It also says what is missing.
        get().close()
        return open(one.item, 'open', one.item.files && one.index)
      }
      leaveOut(({ key }) => key === one.key)
      await load()
      const item = useHistoryStore.getState().items?.find(({ id }) => id === one.item.id)
      const isThere = item && filesOf(item).some(({ key }) => key === one.key)
      const why = isThere ? 'cannot be played here' : 'was moved or deleted'
      if (get().list) set({ note: `Left out, because it ${why}: ${one.title}` })
    },
  }
})

/** What a press on the picture of a saved video does. Other files open in the app that Windows or Android has. */
export function useOpenSaved(item: SavedVideo) {
  const watch = useWatchStore((state) => state.open)
  const openFile = useHistoryStore((state) => state.open)
  const isWatch = canWatch(item)
  return {
    isWatch,
    name: isWatch ? 'Watch' : 'Open file',
    run: () => (isWatch ? watch(item) : void openFile(item, 'open')),
  }
}

/** What is being watched now. */
export function useWatched() {
  const { list, at } = useWatchStore()
  return {
    now: list?.[at] ?? null,
    hasBefore: at > 0,
    hasNext: list !== null && at < list.length - 1,
  }
}

/** Something plays that a sound of Grabmux would disturb. */
export function isWatching(): boolean {
  const { list, isPaused } = useWatchStore.getState()
  return list !== null && !isPaused
}

/** The outer parts of the picture, where holding plays it fast. In the middle it opens the options. */
export const isEdge = (x: number, width: number): boolean => x < width * 0.28 || x > width * 0.72
