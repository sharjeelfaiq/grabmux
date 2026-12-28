import { create } from 'zustand'
import { useAppStore } from '@shared/ui/app/app-store'
import { useHistoryStore } from '@shared/ui/saved/history-store'
import { placeOf } from '@shared/ui/saved/place-store'
import { goOn, hearPlayer, isSaidLongEnough, keepHere, leave, type Aim } from './watch-place'
import {
  historyEntries,
  isPicture,
  kindOf,
  type HistoryFilter,
  type SavedVideo,
} from '@shared/ui/saved/history-view'

/** One file that can be opened here. */
export interface Shown {
  key: string
  kind: 'video' | 'sound' | 'photo'
  title: string
  file: string
}
/** One from the history. A video that was split has several. */
export interface Watched extends Shown {
  item: SavedVideo
  /** The number of the file, if the video was split. */
  index: number
}
/** Otherwise it is a status that WhatsApp keeps on the phone. */
export const isFromHistory = (one: Shown): one is Watched => 'item' in one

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
  /** What can be opened, in the order of the page it is from. Null when the page is not open. */
  list: Shown[] | null
  at: number
  /** The number of the saved video that is watched, or was watched last, so that its place can be found again. */
  last: number | null
  /** From where the present one came: from below, from above, or it is the first. */
  way: 'next' | 'before' | null
  isPaused: boolean
  isMuted: boolean
  speed: number
  /** An edge is held. */
  isFast: boolean
  /** Only the picture is in view. */
  isBare: boolean
  /** The picture fills the screen. Null while the app decides. */
  fills: boolean | null
  areOptionsOpen: boolean
  /** The user has opened the list of the keys or the touches. */
  hasSeenWays: boolean
  after: After
  goTo: Aim
  /** A long video goes on from this second, where the user stopped it. */
  from: number | null
  /** What was left out, and why. */
  note: string | null
  /** From this second. Without it, a long video goes on where the user stopped it. */
  open: (item: SavedVideo, seconds?: number) => void
  /** Shows files that are not in the history. The function says why one of them cannot be shown. */
  openOthers: (list: Shown[], key: string, whyNot: WhyNot) => void
  /** Takes out what is gone. The note is for the user who was looking at one of them. */
  forget: (isGone: (one: Shown) => boolean, note: string) => void
  /** Goes on from this second. */
  jump: (seconds: number) => void
  /** The first second of this video, also if it was split. */
  startOver: () => void
  close: () => void
  /** Goes to another one. There is none before the first and after the last. */
  show: (at: number) => void
  change: (change: Partial<Pick<WatchStore, Changeable>>) => void
  /** Opens the file or its folder in another app. */
  openElsewhere: (action: 'open' | 'show') => Promise<void>
  /** The player tells where it is. */
  tell: (seconds: number, all: number) => void
  /** The end was reached. */
  end: () => void
  /** The file is not there, or this device cannot play it. */
  fail: () => Promise<void>
}
/** Null if it has left the list already. */
type WhyNot = (one: Shown) => Promise<string | null>
type Changeable =
  | 'isPaused'
  | 'isMuted'
  | 'speed'
  | 'isFast'
  | 'isBare'
  | 'fills'
  | 'areOptionsOpen'
  | 'hasSeenWays'
  | 'after'
  | 'note'
  | 'from'

const START = {
  list: null,
  at: 0,
  way: null,
  isPaused: false,
  isMuted: false,
  speed: 1,
  isFast: false,
  isBare: false,
  fills: null,
  areOptionsOpen: false,
  hasSeenWays: false,
  after: 'repeat',
  goTo: null,
  from: null,
  note: null,
} as const

/** The files of a saved video of these kinds. Those that are gone are left out. */
export function filesOf(item: SavedVideo, ...kinds: Shown['kind'][]): Watched[] {
  const kind = kinds.find((kind) => kind === kindOf(item))
  if (!kind) return []
  // A picture can have the description of its video beside it, as a file of text.
  const isOther = (file: string) => kind === 'photo' && !isPicture(file)
  return (item.files ?? [item]).flatMap(({ title, file, bytes }, index) =>
    bytes === null || isOther(file)
      ? []
      : { key: `${item.id}-${index}`, kind, item, index, title, file },
  )
}

export const canWatch = (item: SavedVideo): boolean => filesOf(item, 'video').length > 0
export const isPhoto = (item: SavedVideo): boolean => filesOf(item, 'photo').length > 0

/** Says why a file is not played. Looking for it also marks it in the list. */
export async function whyLeftOut(one: Watched): Promise<string> {
  await useHistoryStore.getState().load()
  const item = useHistoryStore.getState().items?.find(({ id }) => id === one.item.id)
  const isThere =
    item && filesOf(item, 'video', 'sound', 'photo').some(({ key }) => key === one.key)
  const cannot = one.kind === 'photo' ? 'cannot be shown here' : 'cannot be played here'
  const why = isThere ? cannot : 'was moved or deleted'
  return `Left out, because it ${why}: ${one.title}`
}

/** What another app only shows has no place. */
const savedOne = (one: Shown | undefined) => (one && isFromHistory(one) ? one : null)

const lookAt = (item: SavedVideo) => filesOf(item, 'video', 'photo')

export const useWatchStore = create<WatchStore>((set, get) => {
  /** The one that the user has pressed, until they go on to another. */
  let asked: string | null = null
  let whyNot: WhyNot = () => Promise.resolve(null)

  const leaveOut = (isGone: (one: Shown) => boolean) => {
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
  useAppStore.subscribe(({ page, part }, before) => {
    if (page === 'watch') return
    const isAway = before.page !== page || before.part !== part
    if (isAway && before.page !== 'watch' && get().last !== null) set({ last: null })
    if (!get().list) return
    leave()
    set(START)
  })
  // The user may delete one while watching.
  useHistoryStore.subscribe(({ items }, before) => {
    if (!get().list || items === before.items) return
    const there = new Set(items?.flatMap(lookAt).map(({ key }) => key))
    leaveOut((one) => isFromHistory(one) && !there.has(one.key))
  })

  return {
    ...START,
    last: null,
    open: (item, seconds) => {
      const { items, view, filter } = useHistoryStore.getState()
      const listOf = (filter: HistoryFilter) =>
        historyEntries(items ?? [], [], filter, view).flatMap((entry) =>
          entry.kind === 'saved' ? lookAt(entry.item) : [],
        )
      const hasIt = (list: Watched[]) => list.some((one) => one.item.id === item.id)
      const whole = listOf('all')
      // It may be shown somewhere else than in this list.
      const all = [listOf(filter), whole].find(hasIt) ?? [...lookAt(item), ...whole]
      const first = all.findIndex((one) => one.item.id === item.id)
      if (first === -1) return
      const place = seconds === undefined ? placeOf(item) : null
      const goesOn = (one: Watched) => one.item.id === item.id && one.index === place?.index
      const at = Math.max(all.findIndex(goesOn), first)
      asked = all[at]!.key
      leave()
      const start = seconds === undefined ? goOn(all[at]!) : { goTo: { seconds } }
      set({ ...START, list: all, at, ...start })
      useAppStore.getState().openPage('watch')
    },
    openOthers: (list, key, why) => {
      const at = list.findIndex((one) => one.key === key)
      if (at === -1) return
      whyNot = why
      set({ ...START, list, at, last: null })
      useAppStore.getState().openPage('watch')
    },
    forget: (isGone, note) => {
      const now = get().list?.[get().at]
      leaveOut(isGone)
      if (now && isGone(now) && get().list) set({ note })
    },
    jump: (seconds) => set({ goTo: { seconds }, from: null, isPaused: false, note: null }),
    startOver: () => {
      const { list, at, jump } = get()
      const now = savedOne(list?.[at])
      const first = now ? list!.findIndex((one) => savedOne(one)?.item === now.item) : -1
      if (first !== -1 && first !== at) get().show(first)
      jump(0)
    },
    close: () => useAppStore.getState().openPage('home'),
    show: (wanted) => {
      const { list, at } = get()
      if (!list || wanted === at || wanted < 0 || wanted >= list.length) return
      asked = null
      const way = wanted > at ? 'next' : 'before'
      leave()
      set({ at: wanted, way, ...goOn(savedOne(list[wanted])), isPaused: false, isFast: false })
      set({ areOptionsOpen: false, note: null })
    },
    change: (change) => {
      set(change)
      if (change.isPaused) keepHere()
    },
    openElsewhere: async (action) => {
      const one = get().list?.[get().at]
      if (!one || !isFromHistory(one)) return
      set({ isPaused: true })
      await useHistoryStore.getState().open(one.item, action, one.item.files && one.index)
      const { problem } = useHistoryStore.getState()
      if (problem && get().list) set({ note: problem })
    },
    tell: (seconds, all) => {
      const { list, at, goTo, from } = get()
      const one = list?.[at]
      if (!one || !isFromHistory(one) || !(all > 0)) return
      if (hearPlayer(one, seconds, all, goTo) && isSaidLongEnough(from, seconds))
        set({ from: null })
    },
    end: () => {
      const { list, at, after, show } = get()
      if (after === 'next' && list && at < list.length - 1) show(at + 1)
      else if (after !== 'repeat') set({ isPaused: true })
    },
    fail: async () => {
      const one = get().list?.[get().at]
      if (!one) return
      if (!isFromHistory(one)) {
        const note = await whyNot(one)
        if (note && get().list?.[get().at] === one) set({ note })
        return
      }
      const { open } = useHistoryStore.getState()
      if (one.key === asked) {
        // Another app may know how to play what the user has pressed. It also says what is missing.
        get().close()
        return open(one.item, 'open', one.item.files && one.index)
      }
      leaveOut(({ key }) => key === one.key)
      const note = await whyLeftOut(one)
      if (get().list) set({ note })
    },
  }
})

useWatchStore.subscribe(({ list, at, last }) => {
  const now = savedOne(list?.[at])?.item.id
  if (now !== undefined && now !== last) useWatchStore.setState({ last: now })
})

/** What is being watched now. */
export function useWatched() {
  const { list, at } = useWatchStore()
  const kindAt = (at: number) => (list?.[at]?.kind === 'photo' ? 'photo' : 'video')
  return {
    now: list?.[at] ?? null,
    nextLabel: `Next ${kindAt(at + 1)}`,
    beforeLabel: `${kindAt(at - 1) === 'photo' ? 'Photo' : 'Video'} before this one`,
    hasBefore: at > 0,
    hasNext: list !== null && at < list.length - 1,
  }
}

/** A video plays in Grabmux now. */
export function isWatching(): boolean {
  const { list, at, isPaused } = useWatchStore.getState()
  return list?.[at]?.kind === 'video' && !isPaused
}

/** The outer parts of the picture, where holding plays it fast. In the middle it opens the options. */
export const isEdge = (x: number, width: number): boolean => x < width * 0.28 || x > width * 0.72
