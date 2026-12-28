import { depthOf, pageAbove, useAppStore, type HomePart, type Page } from '@shared/ui/app/app-store'
import { useGuideStore } from '@shared/ui/guide/guide-store'
import { useVideoStore } from '@shared/ui/video/video-store'
import { useWatchStore } from '@shared/ui/watch/watch-store'
import { create } from 'zustand'
import { useStatusStore } from '../statuses/status-store'
import { showText, useTextStore } from './text-store'

/** What opens from the parts of Home, and leads back to them. */
type Extra = 'search' | 'planned' | 'unfinished' | 'lists'
/** Where the user is. The first three are beside each other in the bar. */
export type Place = HomePart | 'statuses' | Extra | Exclude<Page, 'home'>

const usePlaceStore = create<{ extra: Extra | null }>(() => ({ extra: null }))

export const openExtra = (extra: Extra | null): void => usePlaceStore.setState({ extra })

const placeIn = (page: Page, part: HomePart, isStatuses: boolean, extra: Extra | null): Place =>
  page !== 'home' ? page : isStatuses ? 'statuses' : (extra ?? part)

export function usePlace(): Place {
  const { page, part } = useAppStore()
  const isStatuses = useStatusStore((state) => state.isOpen)
  const extra = usePlaceStore((state) => state.extra)
  // What is wrong with a link is said beside the field.
  const isRejected = useVideoStore(({ state }) => state.status === 'rejected')
  return placeIn(page, part, isStatuses, isRejected ? 'search' : extra)
}

/** The parts beside each other. */
export type BarPlace = HomePart | 'statuses'

/** In the order of the bar. Without WhatsApp there are two. */
export function useBarPlaces(): readonly BarPlace[] {
  const hasStatuses = useStatusStore(({ apps, isOpen }) => apps.length > 0 || isOpen)
  return hasStatuses ? ['saved', 'statuses', 'downloading'] : ['saved', 'downloading']
}

export function showBarPlace(place: BarPlace): void {
  const { isOpen } = useStatusStore.getState()
  if (place === (isOpen ? 'statuses' : useAppStore.getState().part)) return
  if (place === 'statuses') showStatuses()
  else showPart(place)
}

/** The part under the finger, while a swipe is on its way. The bar shows it already. */
const usePassingStore = create<{ passing: BarPlace | null }>(() => ({ passing: null }))
export const usePassing = (): BarPlace | null => usePassingStore((state) => state.passing)
export function passBy(passing: BarPlace | null): void {
  if (usePassingStore.getState().passing !== passing) usePassingStore.setState({ passing })
}

export const isInBar = (place: Place): place is BarPlace =>
  place === 'saved' || place === 'statuses' || place === 'downloading'

/** For the direction from which a place comes in. */
export function depthOfPlace(place: Place): number {
  if (isInBar(place)) return 0
  const isExtra =
    place === 'search' || place === 'planned' || place === 'unfinished' || place === 'lists'
  return isExtra ? 1 : depthOf(place)
}

/** As they are called in the bar and in the menu of the icon. */
export const BAR_WORDS = {
  paste: 'Paste',
  saved: 'Saved',
  statuses: 'Statuses',
  downloading: 'Downloading',
} as const

/** Closes what is above the parts of Home. */
export function showHome(): void {
  showText(null)
  useStatusStore.getState().close()
  openExtra(null)
}

export function showPart(part: HomePart): void {
  showHome()
  useAppStore.getState().openPart(part)
}

export function showStatuses(): void {
  showPart('saved')
  void useStatusStore.getState().open()
}

export function closeSearch(): void {
  openExtra(null)
  useVideoStore.getState().changeLink('', true)
}

/** Reads what was copied. Without a link in it, the page for typing and searching opens. */
export async function paste(): Promise<void> {
  await useVideoStore.getState().pasteLink()
  const { status } = useVideoStore.getState().state
  if (status !== 'empty' && status !== 'rejected') return
  // The statuses would hide that page.
  useStatusStore.getState().close()
  if (status === 'empty') openExtra('search')
}

/** From Settings and the pages below it. Some can also be opened from the search or by a hint. */
export function leavePage(): void {
  const { page, openPage } = useAppStore.getState()
  const isBelowVideos =
    usePlaceStore.getState().extra !== null ||
    (page === 'functions' && useGuideStore.getState().isFromVideos)
  openPage(isBelowVideos ? 'home' : pageAbove(page))
}

/** Goes one step back inside the app. False when there is no such step. */
export function goBack(): boolean {
  if (useTextStore.getState().shown) {
    showText(null)
    return true
  }
  const { page, part } = useAppStore.getState()
  const { isBare, change } = useWatchStore.getState()
  if (page === 'watch' && isBare) {
    change({ isBare: false, note: null })
    return true
  }
  if (page !== 'home') {
    leavePage()
    return true
  }
  const { extra } = usePlaceStore.getState()
  if (extra === 'search' || useVideoStore.getState().state.status === 'rejected') {
    closeSearch()
    return true
  }
  if (extra) {
    openExtra(null)
    return true
  }
  const statuses = useStatusStore.getState()
  if (statuses.isOpen && statuses.ticked.length > 0) {
    statuses.clearTicks()
    return true
  }
  if (part === 'saved' && !statuses.isOpen) return false
  showPart('saved')
  return true
}
