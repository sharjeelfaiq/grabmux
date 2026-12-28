import { useWatchStore } from '@shared/ui/watch/watch-store'
import { use, useEffect, useLayoutEffect, useRef, type ComponentRef, type RefObject } from 'react'
import type { NativeScrollEvent, NativeSyntheticEvent, ScrollView } from 'react-native'
import { listIn } from '../features/saved/drag-page'
import { boxOf, placeOn, type ShownView } from '../features/saved/picture-places'
import { IsCovered, PageName } from '../ui/moving-page'

type ScrollNews = NativeSyntheticEvent<NativeScrollEvent>

function keepIn(place: { y: number }, { nativeEvent }: ScrollNews): void {
  // A hidden page has no height, and Android then says that it is at its beginning.
  if (nativeEvent.layoutMeasurement.height > 0) place.y = nativeEvent.contentOffset.y
}

type Scroll = ComponentRef<typeof ScrollView>

/** Below a video, the list goes along with the one that is watched, so that its place is in view afterwards. */
function useWatchedInView(scroll: RefObject<Scroll | null>, place: { y: number }, below: number) {
  const last = useWatchStore((state) => state.last)
  const page = use(PageName)
  const isCovered = use(IsCovered)
  useLayoutEffect(() => {
    if (!isCovered || last === null) return
    // It has the functions of a view too.
    const list = boxOf(scroll.current as ShownView | null)
    // Far down, only the list knows where it would be.
    const picture =
      boxOf(placeOn(page, last)?.view.current) ?? listIn(place)?.boxOf(`saved-${last}`) ?? null
    if (!list || !picture) return
    const [top, room] = [picture.y - list.y, list.height - below - picture.height]
    if (top < 0 || top > room)
      scroll.current?.scrollTo({ y: place.y + top - room / 2, animated: false })
  }, [isCovered, last, page, scroll, place, below])
}

/**
 * For a page that is hidden or taken away and comes back. It goes on where the user was. So much at its lower
 * edge is covered.
 */
export function useScrollPlace(place: { y: number }, below = 0) {
  const ref = useRef<Scroll>(null)
  useWatchedInView(ref, place, below)
  useEffect(() => ref.current?.scrollTo({ y: place.y, animated: false }), [place])
  const onScroll = (event: ScrollNews) => keepIn(place, event)
  return { ref, onScroll }
}
