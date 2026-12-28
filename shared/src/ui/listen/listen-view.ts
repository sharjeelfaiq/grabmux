import { useAppStore } from '@shared/ui/app/app-store'
import { useHistoryStore } from '@shared/ui/saved/history-store'
import { kindOf, type SavedVideo } from '@shared/ui/saved/history-view'
import { canListen, useListenStore } from './listen-store'
import { canWatch, isPhoto, isWatching, useWatchStore } from '@shared/ui/watch/watch-store'

/** What a press on the picture of a saved video or photo does. Other files open in the app that Windows or Android has. */
export function useOpenSaved(item: SavedVideo) {
  const watch = useWatchStore((state) => state.open)
  const listen = useListenStore((state) => state.open)
  const openFile = useHistoryStore((state) => state.open)
  const isSound = kindOf(item) === 'sound' && canListen(item)
  if (canWatch(item)) return { name: 'Watch', isPlayed: true, run: () => watch(item) }
  if (isPhoto(item)) return { name: 'Open photo', isPlayed: false, run: () => watch(item) }
  if (isSound) return { name: 'Play', isPlayed: true, run: () => listen(item) }
  return { name: 'Open file', isPlayed: false, run: () => void openFile(item, 'open') }
}

/** The same for one file of a video that was split into its chapters. */
export function useOpenPiece(item: SavedVideo) {
  const listen = useListenStore((state) => state.open)
  const openFile = useHistoryStore((state) => state.open)
  const isSound = kindOf(item) === 'sound' && canListen(item)
  const run = (index: number) =>
    isSound ? listen(item, undefined, index) : void openFile(item, 'open', index)
  return { name: isSound ? 'Play' : 'Open file', run }
}

/** What both apps show of it. */
export function useListening() {
  const { list, at, note, isMixed } = useListenStore()
  const now = list?.[at]
  // A page that fills the window with a video has no place for it.
  const isWatchPage = useAppStore((state) => state.page === 'watch')
  if (!list || !now) return null
  return {
    now,
    note,
    isWatchPage,
    /** Only a list has an order. */
    turns: list.length > 1 ? { chosen: isMixed } : null,
    place: list.length > 1 ? `${at + 1} of ${list.length}` : null,
    hasBefore: at > 0,
    hasNext: at < list.length - 1,
  }
}

/** Something plays that a sound of Grabmux would disturb. */
export function isHearing(): boolean {
  const { list, isPaused } = useListenStore.getState()
  return isWatching() || (list !== null && !isPaused)
}
