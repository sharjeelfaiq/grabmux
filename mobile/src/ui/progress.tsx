import { glideMs } from '@shared/facts/downloads/pace'
import { useEffect, useRef, useState } from 'react'
import { Animated, AppState, Easing, View } from 'react-native'
import { useColours } from './colours'
import { hasMotion, timing, useMotionStore } from './motion'

/**
 * Two styles that show so many percent of something: one for what covers it from the left, and one
 * for the content inside, which stays where it is. Android can move both without the rest of the app.
 */
export function useGlide(percent: number, width: number) {
  const [line] = useState(() => new Animated.Value(percent))
  const last = useRef(percent)
  useEffect(() => {
    const ms = glideMs(last.current, percent)
    last.current = percent
    if (ms > 0 && hasMotion() && AppState.currentState !== 'background') {
      Animated.timing(line, { ...timing('long'), duration: ms, toValue: percent }).start()
    } else line.setValue(percent)
  }, [line, percent])
  const from = (left: number) =>
    line.interpolate({ inputRange: [0, 100], outputRange: [left, 0], extrapolate: 'clamp' })
  return {
    // Before its first layout, nothing is known about its place.
    cover: { opacity: width === 0 ? 0 : 1, transform: [{ translateX: from(-width) }] },
    content: { transform: [{ translateX: from(width) }] },
  }
}

const BAR = { height: 4, borderRadius: 2, overflow: 'hidden' } as const

/** How far a download is, as a thin bar. */
export function ProgressBar({ percent }: { percent: number }) {
  const colours = useColours()
  const [width, setWidth] = useState(0)
  const { cover } = useGlide(percent, width)
  return (
    <View
      style={[BAR, { backgroundColor: colours.border }]}
      onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}
    >
      <Animated.View style={[BAR, { backgroundColor: colours.primary }, cover]} />
    </View>
  )
}

/** Grabmux waits for an answer. Without motion, the words beside it say so alone. */
export const WaitingLine = () => useMotionStore((state) => state.hasMotion) && <RunningLine />

/** A piece of a line runs from left to right, again and again. */
function RunningLine() {
  const colours = useColours()
  const [width, setWidth] = useState(0)
  const [place] = useState(() => new Animated.Value(0))
  useEffect(() => {
    const run = { toValue: 1, duration: 1400, easing: Easing.inOut(Easing.quad) }
    const runs = Animated.loop(Animated.timing(place, { ...run, useNativeDriver: true }))
    runs.start()
    return () => runs.stop()
  }, [place])
  const translateX = place.interpolate({
    inputRange: [0, 1],
    outputRange: [-width / 3, width],
  })
  return (
    <View
      importantForAccessibility="no-hide-descendants"
      style={[BAR, { backgroundColor: colours.border }]}
      onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}
    >
      <Animated.View
        style={[
          BAR,
          { width: '33.3%', backgroundColor: colours.primary, transform: [{ translateX }] },
        ]}
      />
    </View>
  )
}
