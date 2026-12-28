import type { Way } from '@shared/ui/common/way'
import { useEffect, useRef, useState } from 'react'
import { AccessibilityInfo, Animated, Easing, LayoutAnimation } from 'react-native'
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

/** For Animated. Only what the native driver can move, so that a busy app does not slow it down. */
export const timing = (time: keyof typeof TIMES, curve?: keyof typeof CURVES) => ({
  duration: TIMES[time],
  easing: curve ? Easing.bezier(...CURVES[curve]) : Easing.linear,
  useNativeDriver: true,
})

/** Springs for place and shape, from docs/design. Only "press", for small parts, goes past its place. */
export const SPRINGS = {
  /** Pages, panels and questions. */
  page: { damping: 0.9, stiffness: 700 },
  /** A small part that is pressed or chosen. */
  press: { damping: 0.6, stiffness: 800 },
} as const

/** For Animated.spring, which wants the friction in place of the part of it that stops all swinging. */
export const springing = (name: keyof typeof SPRINGS) => {
  const { damping, stiffness } = SPRINGS[name]
  return { stiffness, damping: 2 * damping * Math.sqrt(stiffness), mass: 1, useNativeDriver: true }
}

/**
 * How far, how fast and how long a finger has to go, for every touch of the app. What Android itself moves, like the
 * parts beside each other and the videos below each other, goes on from the half of its size or with a flick.
 */
export const PULL = {
  /** Something that is pulled goes away after this part of its size. */
  far: 0.35,
  /** Or with so many dp in a second. */
  fast: 500,
} as const
/** After so many milliseconds a press counts as holding, while a video plays. */
export const HOLD_MS = 300
/** For SwipeAway. What follows the finger has no time of its own, and glides only once it was let go. */
export const pulling = () => ({
  ...PULL,
  glideMs: hasMotion() ? TIMES.short : 0,
  curve: CURVES.comes,
})

/** So far sideways a page or a step comes from, in dp. */
export const sideOf = (way: Way | undefined): number =>
  way === undefined ? 0 : way === 'deeper' ? 24 : -24

interface MotionStore {
  /** Null until Android has answered, and false when it shall not show animations. */
  hasMotion: boolean | null
}
export const useMotionStore = create<MotionStore>(() => ({ hasMotion: null }))
export const hasMotion = () => useMotionStore.getState().hasMotion === true

/** A place, a size or a corner of a small part. It springs to what is wanted, or is there at once with less motion. */
export function useSprung(wanted: number): Animated.Value {
  const last = useRef(wanted)
  const [value] = useState(() => new Animated.Value(wanted))
  useEffect(() => {
    if (last.current === wanted) return
    last.current = wanted
    if (hasMotion()) Animated.spring(value, { ...springing('press'), toValue: wanted }).start()
    else value.setValue(wanted)
  }, [value, wanted])
  return value
}

let isStill = false
/** Somebody has put the parts by hand where the next change shows them, so nothing glides once more. */
export const keepStill = (wanted: boolean) => void (isStill = wanted)

/**
 * With the next change of the page, its parts glide to their new places, and what is new appears. Call
 * it before the change. What goes is gone at once, so that nothing waits for it.
 */
export function moveNext(): void {
  if (isStill || !hasMotion()) return
  const { linear, easeInEaseOut } = LayoutAnimation.Types
  LayoutAnimation.configureNext({
    duration: TIMES.long,
    create: { type: linear, property: LayoutAnimation.Properties.opacity, duration: TIMES.short },
    update: { type: easeInEaseOut },
  })
}

/** Follows "Remove animations" of Android. */
export function watchMotion(): () => void {
  const setReduced = (isReduced: boolean) => useMotionStore.setState({ hasMotion: !isReduced })
  AccessibilityInfo.isReduceMotionEnabled().then(setReduced, () => setReduced(true))
  const change = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced)
  return () => change.remove()
}
