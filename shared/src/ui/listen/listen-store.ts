import { create } from 'zustand'
import { useHistoryStore } from '@shared/ui/saved/history-store'
import { historyEntries, kindOf, type SavedVideo } from '@shared/ui/saved/history-view'
import { filesOf, useWatchStore, whyLeftOut, type Watched } from '@shared/ui/watch/watch-store'

/** What the player of each app does. It goes on to the next one by itself, also with the screen off. */
export interface SoundOutput {
  /** Plays this one from there, and the others after it. */
  open: (files: Watched[], at: number, seconds: number) => void
  /** Others stand around the one that plays, which is not disturbed. */
  arrange: (files: Watched[], at: number) => void
  show: (at: number) => void
  play: () => void
  pause: () => void
  seek: (seconds: number) => void
  setSpeed: (speed: number) => void
  /** Pauses after so many minutes, or when this one ends. */
  setSleep: (sleep: Sleep | null) => void
  close: () => void
}
type Sleep = number | 'end'

/** What the player tells, also when a headset or the lock screen has changed it. */
export interface SoundNews {
  key: string
  seconds: number
  all: number
  isPaused: boolean
  /** The sleep timer has just paused it. */
  isAsleep?: boolean
}

export const SLEEPS: { value: Sleep | null; label: string }[] = [
  { value: null, label: 'Off' },
  { value: 15, label: '15 minutes' },
  { value: 30, label: '30 minutes' },
  { value: 60, label: '1 hour' },
  { value: 'end', label: 'When this one ends' },
]
export const TURNS = [
  { value: false, label: 'In order' },
  { value: true, label: 'Mixed' },
]
/** How far back and forward go. */
export const STEP_SECONDS = 15

/** Shorter ones begin at their beginning. */
const LONG_SECONDS = 10 * 60
/** So near to its beginning or end, a recording has no place to remember. */
const EDGE_SECONDS = 30
/** The place is written down so often while it plays. */
const KEEP_EVERY_SECONDS = 15

interface ListenStore {
  /** What is played one after the other. Null when nothing is open. */
  list: Watched[] | null
  at: number
  isPaused: boolean
  seconds: number
  all: number
  speed: number
  isMixed: boolean
  sleep: Sleep | null
  /** The large view is open. */
  isLarge: boolean
  /** What was left out, and why. */
  note: string | null
  /** From this second, or from where the user stopped a long recording. */
  open: (item: SavedVideo, seconds?: number, index?: number) => void
  show: (at: number) => void
  turn: () => void
  /** Goes on or back by so many seconds. */
  step: (by: number) => void
  seek: (seconds: number) => void
  setSpeed: (speed: number) => void
  mix: (isMixed: boolean) => void
  setSleep: (sleep: Sleep | null) => void
  showLarge: (isLarge: boolean) => void
  close: () => void
}

const START = {
  ...{ list: null, at: 0, isPaused: false, seconds: 0, all: 0 },
  ...{ sleep: null, isLarge: false, note: null },
} as const

let output: SoundOutput | null = null
/** Each app has a player of its own. */
export const plugSound = (player: SoundOutput): void => void (output = player)

/** Where the user stopped each recording since the start. The history knows the older ones. */
const places = new Map<number, SavedVideo['place'] | null>()
/** Their order on the page, while they are mixed. */
let ordered: Watched[] = []
/** The one that the user has pressed, until something else plays. */
let asked: string | null = null

export const LISTEN_ONLY = 'Listen only'
/** Of sound, and of a video without its picture. */
export const canListen = (item: SavedVideo): boolean => filesOf(item, 'sound', 'video').length > 0

export const useListenStore = create<ListenStore>((set, get) => ({
  ...START,
  speed: 1,
  isMixed: false,
  open: (item, seconds, index) => {
    const mine = filesOf(item, 'sound', 'video')
    const place = places.has(item.id) ? places.get(item.id) : item.place
    const wanted = index ?? (seconds === undefined ? place?.index : undefined)
    const first = mine.find((one) => one.index === wanted) ?? mine[0]
    if (!first) return
    keepPlace()
    const { list: watched, close: endWatching } = useWatchStore.getState()
    if (watched) endWatching()
    ordered = around(item, mine)
    asked = first.key
    const list = get().isMixed ? mix(ordered, first.key) : ordered
    const at = list.findIndex(({ key }) => key === first.key)
    const from = seconds ?? (place?.index === first.index ? place.seconds : 0)
    // Someone who falls asleep may choose another one first.
    const { sleep } = get()
    set({ ...START, sleep, list, at, seconds: from, all: lengthOf(first) })
    output?.open(list, at, from)
    output?.setSpeed(get().speed)
  },
  show: (at) => {
    if (!get().list?.[at]) return
    keepPlace()
    output?.show(at)
  },
  turn: () => (get().isPaused ? output?.play() : output?.pause()),
  step: (by) => get().seek(get().seconds + by),
  seek: (wanted) => {
    const { all } = get()
    const seconds = Math.max(all > 0 ? Math.min(wanted, all) : wanted, 0)
    set({ seconds })
    output?.seek(seconds)
  },
  setSpeed: (speed) => {
    set({ speed })
    output?.setSpeed(speed)
  },
  mix: (isMixed) => {
    const { list, at } = get()
    const now = list?.[at]
    set({ isMixed })
    if (now) arrange(isMixed ? mix(ordered, now.key) : ordered)
  },
  setSleep: (sleep) => {
    set({ sleep })
    output?.setSleep(sleep)
  },
  showLarge: (isLarge) => set({ isLarge }),
  close: () => {
    keepPlace()
    set(START)
    output?.close()
  },
}))

/** What the history knows of it. Zero for a part of a video that was split. */
const lengthOf = ({ item }: Watched): number => (item.files ? 0 : (item.durationSeconds ?? 0))

/** The same one goes on, and the others stand in this order around it. */
function arrange(list: Watched[]): void {
  const { list: before, at: was } = useListenStore.getState()
  const at = list.findIndex(({ key }) => key === before?.[was]?.key)
  if (at === -1) return
  useListenStore.setState({ list, at })
  output?.arrange(list, at)
}

/**
 * What plays with it: all sound in the order of the page Saved. A video is heard alone, or with all of the
 * collection that is open.
 */
function around(item: SavedVideo, mine: Watched[]): Watched[] {
  const { items, view } = useHistoryStore.getState()
  const isVideo = kindOf(item) === 'video'
  if (isVideo && view.collection === null) return mine
  const list = historyEntries(items ?? [], [], isVideo ? 'all' : 'sound', view).flatMap((entry) =>
    entry.kind === 'saved' ? filesOf(entry.item, 'sound', 'video') : [],
  )
  // It may be shown somewhere else than in this list.
  return list.some((one) => one.item.id === item.id) ? list : [...mine, ...list]
}

/** By chance, after the one that plays. */
function mix(list: Watched[], first: string): Watched[] {
  const rest = list.filter(({ key }) => key !== first)
  for (let i = rest.length - 1; i > 0; i--) {
    const other = Math.floor(Math.random() * (i + 1))
    ;[rest[i], rest[other]] = [rest[other]!, rest[i]!]
  }
  return [...list.filter(({ key }) => key === first), ...rest]
}

/** Remembers where a long recording is, and nothing about a short one. */
function keepPlace(): void {
  const { list, at, seconds, all } = useListenStore.getState()
  const one = list?.[at]
  if (!one || all === 0) return
  const { item, index } = one
  if ((item.durationSeconds ?? all) < LONG_SECONDS) return
  const isFirst = index === 0
  const isLast = index === (item.files?.length ?? 1) - 1
  const isEdge = (isFirst && seconds < EDGE_SECONDS) || (isLast && all - seconds < EDGE_SECONDS)
  const place = isEdge ? null : { index, seconds: Math.floor(seconds) }
  const before = places.has(item.id) ? places.get(item.id) : item.place
  if (before?.index === place?.index && before?.seconds === place?.seconds) return
  places.set(item.id, place)
  // Without it, the recording only begins at an older place.
  void grabmux.keepPlace({ id: item.id, place }).catch(() => undefined)
}

export function hearNews({ key, seconds, all, isPaused, isAsleep }: SoundNews): void {
  const { list, at, isPaused: was } = useListenStore.getState()
  const found = list?.findIndex((one) => one.key === key) ?? -1
  if (!list || found === -1) return
  const isOther = found !== at
  if (isOther) {
    asked = null
    keepPlace()
  }
  useListenStore.setState({
    ...{ at: found, seconds, isPaused },
    // The player knows it a moment later.
    ...(all > 0 ? { all } : isOther && { all: lengthOf(list[found]!) }),
    ...(isAsleep && { sleep: null }),
    ...(isOther && { note: null }),
  })
  const place = places.get(list[found]!.item.id)
  const isDue = !place || Math.abs(seconds - place.seconds) >= KEEP_EVERY_SECONDS
  if (isDue || (isPaused && !was)) keepPlace()
}

/** The player of the phone was ended by Android. */
export const hearEnd = (): void => {
  keepPlace()
  useListenStore.setState(START)
}

/** The file is not there, or this device cannot play it. */
export async function hearProblem(key: string): Promise<void> {
  const { list, close } = useListenStore.getState()
  const one = list?.find((each) => each.key === key)
  if (!one) return
  if (key === asked) {
    // Another app may know how to play what the user has pressed. It also says what is missing.
    close()
    return useHistoryStore.getState().open(one.item, 'open', one.item.files && one.index)
  }
  leaveOut((each) => each.key === key)
  const note = await whyLeftOut(one)
  if (useListenStore.getState().list) useListenStore.setState({ note })
}

function leaveOut(isGone: (one: Watched) => boolean): void {
  const { list, at, close, isPaused, speed } = useListenStore.getState()
  if (!list?.some(isGone)) return
  ordered = ordered.filter((one) => !isGone(one))
  const left = list.filter((one) => !isGone(one))
  if (!isGone(list[at]!)) return arrange(left)
  const next = list.slice(0, at).filter((one) => !isGone(one)).length
  if (next >= left.length) return close()
  useListenStore.setState({ list: left, at: next, seconds: 0, all: lengthOf(left[next]!) })
  output?.open(left, next, 0)
  output?.setSpeed(speed)
  if (isPaused) output?.pause()
}

// The user may delete one, or take it out of the list.
useHistoryStore.subscribe(({ items }, before) => {
  if (!useListenStore.getState().list || items === before.items) return
  const there = new Set(
    items?.flatMap((item) => filesOf(item, 'sound', 'video')).map(({ key }) => key),
  )
  leaveOut(({ key }) => !there.has(key))
})
// One thing at a time is heard.
useWatchStore.subscribe(({ list }, before) => {
  const listening = useListenStore.getState()
  if (list && !before.list && listening.list && !listening.isPaused) output?.pause()
})
