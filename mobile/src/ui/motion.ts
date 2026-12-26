import { AccessibilityInfo } from 'react-native'
import { create } from 'zustand'

/** How long things move, in milliseconds, from docs/design. A test compares them with that page. */
export const TIMES = {
  /** What only appears. */
  fade: 100,
  /** Small things, and what leaves. */
  short: 200,
  /** What crosses a large part of the screen. */
  long: 300,
} as const

type Curve = [x1: number, y1: number, x2: number, y2: number]
export const CURVES: Record<'comes' | 'moves', Curve> = {
  comes: [0.05, 0.7, 0.1, 1],
  moves: [0.2, 0, 0, 1],
}

interface MotionStore {
  /** Null until Android has answered, and false when it shall not show animations. */
  hasMotion: boolean | null
}
const useMotionStore = create<MotionStore>(() => ({ hasMotion: null }))

/** Follows "Remove animations" of Android. */
export function watchMotion(): () => void {
  const setReduced = (isReduced: boolean) => useMotionStore.setState({ hasMotion: !isReduced })
  AccessibilityInfo.isReduceMotionEnabled().then(setReduced, () => setReduced(true))
  const change = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced)
  return () => change.remove()
}
