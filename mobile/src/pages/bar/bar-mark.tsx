import { useState } from 'react'
import { Animated, I18nManager, type LayoutChangeEvent } from 'react-native'
import { create } from 'zustand'
import { useBarPlaces, type BarPlace } from '../../features/app/place-store'
import { useColours } from '../../ui/colours'
import { hasMotion, springing } from '../../ui/motion'

/** Around the sign of a part, from its top. */
export const MARK = { width: 56, height: 32, top: 7 }

/** So far the row of the parts is scrolled. While a finger swipes, Android itself sets it, however busy the app is. */
const scrolled = new Animated.Value(0)
const usePartWidth = create(() => 0)
let following: { detach: () => void } | null = null

/** From now on the mark goes with the finger that moves this row. */
export function followFinger(row: unknown): void {
  following?.detach()
  const place = [{ nativeEvent: { contentOffset: { x: scrolled } } }]
  following = Animated.attachNativeEvent(row, 'onScroll', place, null)
}

/** The row stands still at a part, after a swipe or a press on the bar. */
export function markPart(index: number, width: number): void {
  following?.detach()
  following = null
  const isTurned = usePartWidth.getState() !== width
  usePartWidth.setState(width, true)
  const toValue = index * width
  if (isTurned || !hasMotion()) scrolled.setValue(toValue)
  else Animated.spring(scrolled, { ...springing('page'), toValue }).start()
}

/** From the left. In a language that is read from the right, the bar begins on the right too. */
export function usePartsInRow(): readonly BarPlace[] {
  const names = useBarPlaces()
  return I18nManager.isRTL ? [...names].reverse() : names
}

/** Behind the sign of the open part. Each part has to say where it is. */
export function useBarMark() {
  const colours = useColours()
  const parts = usePartsInRow()
  const width = usePartWidth()
  const [middles, setMiddles] = useState<Partial<Record<BarPlace, number>>>({})
  const place = (name: BarPlace) => ({
    onLayout: ({ nativeEvent: { layout } }: LayoutChangeEvent) =>
      setMiddles((before) => ({ ...before, [name]: layout.x + layout.width / 2 })),
  })
  const stops = parts.map((name) => middles[name]).filter((middle) => middle !== undefined)
  const isKnown = width > 0 && stops.length === parts.length
  const mark = isKnown && (
    <Animated.View
      testID="bar-mark"
      style={{
        position: 'absolute',
        ...{ left: 0, ...MARK, borderRadius: MARK.height / 2 },
        backgroundColor: colours.chosen,
        transform: [
          {
            translateX: scrolled.interpolate({
              inputRange: parts.map((_name, index) => index * width),
              outputRange: stops.map((middle) => middle - MARK.width / 2),
              extrapolate: 'clamp',
            }),
          },
        ],
      }}
    />
  )
  return { mark, place }
}
