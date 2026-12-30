import { kindOf } from '@shared/facts/saved/kind'
import '@shared/ui/common/grabmux'
import { create } from 'zustand'
import { formatDuration } from '@shared/common/format-duration'
import { useHistoryStore } from './history-store'
import type { SavedVideo } from './history-view'

type Place = NonNullable<SavedVideo['place']>

/** Shorter ones begin at their beginning. */
const LONG_SECONDS = 10 * 60
/** So near to its beginning or end, a recording has no place to remember. */
const EDGE_SECONDS = 30
/** The place is written down so often while it plays. */
const KEEP_EVERY_SECONDS = 15

export const FORGET_PLACE = 'Forget the place'

/** Where the user stopped since the start. The history knows the older ones. */
const usePlaceStore = create<{ places: ReadonlyMap<number, Place | null> }>(() => ({
  places: new Map(),
}))
// An entry that comes back brings its place with it.
useHistoryStore.subscribe(({ items }, before) => {
  if (items === before.items) return
  const there = new Set(items?.map(({ id }) => id))
  usePlaceStore.setState(({ places }) => ({
    places: new Map([...places].filter(([id]) => there.has(id))),
  }))
})

/** What plays has to write down first where it is. */
let writeDown = () => {}
export const beforePlace = (write: () => void): void => void (writeDown = write)

const placeIn = (places: ReadonlyMap<number, Place | null>, item: SavedVideo) =>
  (places.has(item.id) ? places.get(item.id) : item.place) ?? null

/** Where watching and listening go on. Both have the same place. */
export function placeOf(item: SavedVideo): Place | null {
  writeDown()
  return placeIn(usePlaceStore.getState().places, item)
}

interface Playing {
  item: SavedVideo
  /** The number of the file, if the video was split. */
  index: number
}

/** Remembers where a long recording is, and nothing about a short one. */
export function keepPlace({ item, index }: Playing, seconds: number, all: number): void {
  if (all === 0 || (item.durationSeconds ?? all) < LONG_SECONDS) return
  const isFirst = index === 0
  const isLast = index === (item.files?.length ?? 1) - 1
  const isEdge = (isFirst && seconds < EDGE_SECONDS) || (isLast && all - seconds < EDGE_SECONDS)
  write(item, isEdge ? null : { index, seconds: Math.floor(seconds) })
}

/** Whether it has gone on far enough to write it down again. */
export function isPlaceDue({ item }: Playing, seconds: number): boolean {
  const place = usePlaceStore.getState().places.get(item.id)
  return !place || Math.abs(seconds - place.seconds) >= KEEP_EVERY_SECONDS
}

export const forgetPlace = (item: SavedVideo): void => write(item, null)

function write(item: SavedVideo, place: Place | null): void {
  const { places } = usePlaceStore.getState()
  const before = placeIn(places, item)
  if (before?.index === place?.index && before?.seconds === place?.seconds) return
  usePlaceStore.setState({ places: new Map(places).set(item.id, place) })
  // Without it, the recording only begins at an older place.
  void grabmux.keepPlace({ id: item.id, place }).catch(() => undefined)
}

/** How far an unfinished long video was watched, for its picture in Saved. */
export function useWatchedPart(item: SavedVideo): { share: number; text: string } | null {
  const place = placeIn(
    usePlaceStore((state) => state.places),
    item,
  )
  if (!place || kindOf(item) !== 'video' || item.bytes === null) return null
  const parts = item.files?.length ?? 1
  // How long each part of a split video is, nobody wrote down.
  const share = parts > 1 ? place.index / parts : place.seconds / (item.durationSeconds ?? Infinity)
  const text = `stopped at ${formatDuration(place.seconds)}`
  return { share: Math.min(Math.max(share, 0.02), 1), text }
}
