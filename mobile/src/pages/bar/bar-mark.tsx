import { useState } from 'react'
import { Animated, I18nManager, type LayoutChangeEvent, type LayoutRectangle } from 'react-native'
import { create } from 'zustand'
import { useBarPlaces, type BarPlace } from '../../features/app/place-store'
import { useColours } from '../../ui/colours'
import { hasMotion, springing } from '../../ui/motion'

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

/** At the bottom, there on a phone on its side, or at the left edge of a wide window. */
export type BarShape = 'bar' | 'low' | 'rail'

/** Around the sign of a part, from the edge of its button. On a phone on its side it is around the word too. */
export const MARK = {
  bar: { width: 56, height: 32, top: 7 },
  low: { width: 24, height: 40, top: 4 },
  rail: { width: 56, height: 32, top: 4 },
} as const

/** Where the mark is for one part. */
function placeIn(shape: BarShape, { x, y, width }: LayoutRectangle) {
  const mark = MARK[shape]
  if (shape === 'low') return { left: x, top: mark.top, width }
  return { left: x + (width - mark.width) / 2, top: y + mark.top, width: mark.width }
}

/** Behind the sign of the open part. Each part has to say where it is. */
export function useBarMark(shape: BarShape) {
  const colours = useColours()
  const parts = usePartsInRow()
  const partWidth = usePartWidth()
  const [boxes, setBoxes] = useState<Partial<Record<BarPlace, LayoutRectangle>>>({})
  const place = (name: BarPlace) => ({
    onLayout: ({ nativeEvent: { layout } }: LayoutChangeEvent) =>
      setBoxes((before) => ({ ...before, [name]: layout })),
  })
  const places = parts.flatMap((name) => {
    const box = boxes[name]
    return box ? [placeIn(shape, box)] : []
  })
  const [first] = places
  const at = (side: 'left' | 'top') =>
    scrolled.interpolate({
      inputRange: parts.map((_name, index) => index * partWidth),
      outputRange: places.map((one) => one[side]),
      extrapolate: 'clamp',
    })
  const { height } = MARK[shape]
  const mark = first && partWidth > 0 && places.length === parts.length && (
    <Animated.View
      testID="bar-mark"
      style={{
        ...{ position: 'absolute', left: 0, top: 0 },
        ...{ width: first.width, height, borderRadius: height / 2 },
        backgroundColor: colours.chosen,
        transform: [{ translateX: at('left') }, { translateY: at('top') }],
      }}
    />
  )
  return { mark, place }
}
