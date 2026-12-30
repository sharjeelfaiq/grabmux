import { glideMs } from '@shared/facts/downloads/pace'
import { useEffect, useRef, useState } from 'react'
import { Animated, AppState, View, type ViewStyle } from 'react-native'
import { useColours } from '../colours'
import { hasMotion, timing } from '../motion'
import { FILL } from '../picture'

const HEIGHTS = { small: 4, large: 8 } as const
/** Between what is done and what is not. The point at the end is as large. */
const GAP = 4

/** Goes to so many percent by the next report. Android can move what follows it without the rest of the app. */
function useGliding(percent: number): Animated.Value {
  const [line] = useState(() => new Animated.Value(percent))
  const last = useRef(percent)
  useEffect(() => {
    const ms = glideMs(last.current, percent)
    last.current = percent
    if (ms > 0 && hasMotion() && AppState.currentState !== 'background') {
      Animated.timing(line, { ...timing('long'), duration: ms, toValue: percent }).start()
    } else line.setValue(percent)
  }, [line, percent])
  return line
}

/**
 * Two styles that show so many percent of something: one for what covers it from the left, and one
 * for the content inside, which stays where it is. "line" is the percentage itself, which they follow.
 */
export function useGlide(percent: number, width: number) {
  const line = useGliding(percent)
  const from = (left: number) =>
    line.interpolate({ inputRange: [0, 100], outputRange: [left, 0], extrapolate: 'clamp' })
  return {
    line,
    // Before its first layout, nothing is known about its place.
    cover: { opacity: width === 0 ? 0 : 1, transform: [{ translateX: from(-width) }] },
    content: { transform: [{ translateX: from(width) }] },
  }
}

interface ProgressBarProps {
  /** Null for something without an end, like the recording of a stream. Then all of it is yellow. */
  percent: number | null
  /** On the page that is about it. */
  isLarge?: boolean
}

/** How far something is, as a line. What is missing is dark enough to see where the yellow ends. */
export function ProgressBar({ percent, isLarge = false }: ProgressBarProps) {
  const { primary, track } = useColours()
  const [width, setWidth] = useState(0)
  const { line, cover } = useGlide(percent ?? 100, width)
  const height = HEIGHTS[isLarge ? 'large' : 'small']
  const bar = { height, borderRadius: height / 2, overflow: 'hidden' } as const
  // At the beginning the space grows with the yellow part.
  const gap = width > 0 ? (GAP / width) * 100 : 1
  const rest = line.interpolate({
    inputRange: [0, gap, 100],
    outputRange: [0, 2 * GAP, width + GAP],
  })
  const point = line.interpolate({
    inputRange: [95, 97],
    outputRange: [1, 0],
    extrapolate: 'clamp',
  })
  return (
    <View style={bar} onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}>
      <Animated.View
        style={[FILL, bar, { backgroundColor: track, transform: [{ translateX: rest }] }]}
      />
      <Animated.View style={[pointIn(height), { backgroundColor: primary, opacity: point }]} />
      <Animated.View testID="done" style={[FILL, bar, { backgroundColor: primary }, cover]} />
    </View>
  )
}

/** The end of the way, so that it is seen although what is missing is dark. */
const pointIn = (height: number): ViewStyle => ({
  ...{ position: 'absolute', top: (height - GAP) / 2, right: (height - GAP) / 2 },
  ...{ width: GAP, height: GAP, borderRadius: GAP / 2 },
})
