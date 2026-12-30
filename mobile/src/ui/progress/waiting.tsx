import { useEffect, useState, type ReactNode } from 'react'
import { Animated, View, type ViewStyle } from 'react-native'
import { ChangingShape } from '../../../modules/grabmux-engine/changing-shape'
import { useColours } from '../colours'
import { TIMES, useMotionStore } from '../motion'
import { SHAPES } from './shapes'

/** So long nothing says that Grabmux waits. Most answers of the phone itself are there by then. */
const LATE_MS = 200

/** Is seen only after a moment, and has its place from the start. */
export function Late({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  const [opacity] = useState(() => new Animated.Value(0))
  useEffect(() => {
    const comes = { toValue: 1, delay: LATE_MS, duration: TIMES.fade, useNativeDriver: true }
    const coming = Animated.timing(opacity, comes)
    coming.start()
    return () => coming.stop()
  }, [opacity])
  return <Animated.View style={[style, { opacity }]}>{children}</Animated.View>
}

/**
 * The sign that Grabmux waits: a dark shape on yellow, which turns and changes. With less motion it stands
 * still.
 */
export function Sign({ isStill = false }: { isStill?: boolean }) {
  const colours = useColours()
  const hasMotion = useMotionStore((state) => state.hasMotion)
  return (
    <View
      testID="waiting"
      aria-hidden
      importantForAccessibility="no-hide-descendants"
      style={{
        ...{ width: 48, height: 48, borderRadius: 24, padding: 6 },
        backgroundColor: colours.primary,
      }}
    >
      <ChangingShape
        shapes={SHAPES}
        colour={colours['primary-foreground']}
        isStill={hasMotion !== true || isStill}
        style={{ flex: 1 }}
      />
    </View>
  )
}

/** Grabmux waits for an answer. The words beside the sign say for what. */
export const Waiting = ({ children }: { children?: ReactNode }) => (
  <Late style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
    <Sign />
    <View style={{ flex: 1 }}>{children}</View>
  </Late>
)

/** The same in the middle of the place of a picture. Its words stand below the picture. */
export const WaitingInside = () => (
  <Late
    style={{
      ...{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
      ...{ alignItems: 'center', justifyContent: 'center' },
    }}
  >
    <Sign />
  </Late>
)
