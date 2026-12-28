import { useEffect, useRef, type ComponentRef } from 'react'
import type { NativeScrollEvent, NativeSyntheticEvent, ScrollView } from 'react-native'

type ScrollNews = NativeSyntheticEvent<NativeScrollEvent>

function keepIn(place: { y: number }, { nativeEvent }: ScrollNews): void {
  // A hidden page has no height, and Android then says that it is at its beginning.
  if (nativeEvent.layoutMeasurement.height > 0) place.y = nativeEvent.contentOffset.y
}

/** For a page that is hidden or taken away and comes back. It goes on where the user was. */
export function useScrollPlace(place: { y: number }) {
  const ref = useRef<ComponentRef<typeof ScrollView>>(null)
  useEffect(() => ref.current?.scrollTo({ y: place.y, animated: false }), [place])
  const onScroll = (event: ScrollNews) => keepIn(place, event)
  return { ref, onScroll, scrollEventThrottle: 100 }
}
