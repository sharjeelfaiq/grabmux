import type { Way } from '@shared/ui/common/way'
import { useEffect, useRef, useState } from 'react'
import {
  AccessibilityInfo,
  Animated,
  Easing,
  LayoutAnimation,
  type GestureResponderEvent,
  type NativeTouchEvent,
} from 'react-native'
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

/** For Animated: what appears, goes or changes its colour. The native driver moves it, however busy the app is. */
export const timing = (time: keyof typeof TIMES) => ({
  duration: TIMES[time],
  easing: Easing.linear,
  useNativeDriver: true,
})

/** Springs for place and shape, from docs/design. Only "press", for small parts, goes past its place. */
export const SPRINGS = {
  /** Pages, panels, pictures and rows. It ends as soon as they are at their place. */
  page: { damping: 0.9, stiffness: 700 },
  /** A small part that is pressed or chosen. */
  press: { damping: 0.6, stiffness: 800 },
} as const

/**
 * For Animated.spring, which wants the friction in place of the part of it that stops all swinging. What a finger has
 * let go of begins as fast as the finger was, in a second.
 */
export const springing = (name: keyof typeof SPRINGS, velocity = 0) => {
  const { damping, stiffness } = SPRINGS[name]
  const own = { stiffness, damping: 2 * damping * Math.sqrt(stiffness), mass: 1, velocity }
  return { ...own, overshootClamping: name === 'page', useNativeDriver: true }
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
/** For SwipeAway, which has the spring itself. Without a stiffness, what was let go is at its end at once. */
export const pulling = () => ({
  ...PULL,
  ...SPRINGS.page,
  ...(!hasMotion() && { stiffness: 0 }),
})

const RECENT_MS = 100
type Touch = Pick<NativeTouchEvent, 'pageX' | 'pageY' | 'timestamp'>
/** How fast a finger was in the last moment, in dp in a second. One that has stood still before it went is not fast. */
export class FingerSpeed {
  private recent: Touch[] = []

  add({ nativeEvent: { pageX, pageY, timestamp } }: GestureResponderEvent): void {
    this.recent = this.recent.filter((one) => timestamp - one.timestamp < RECENT_MS)
    this.recent.push({ pageX, pageY, timestamp })
  }

  get(): { x: number; y: number } {
    const [first, last] = [this.recent[0], this.recent.at(-1)]
    const seconds = first && last ? (last.timestamp - first.timestamp) / 1000 : 0
    if (!first || !last || !(seconds > 0)) return { x: 0, y: 0 }
    return { x: (last.pageX - first.pageX) / seconds, y: (last.pageY - first.pageY) / seconds }
  }
}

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

/**
 * The sign of a choice. It grows in with the spring, and only fades when it goes. One that is chosen from the start
 * stands still, except when it came with the press itself.
 */
export function useGrown(isOn: boolean, isNew = false) {
  const last = useRef(isOn && !isNew)
  const [[scale, opacity]] = useState(() => {
    const start = Number(isOn && !(isNew && hasMotion()))
    return [new Animated.Value(start), new Animated.Value(start)] as const
  })
  useEffect(() => {
    if (last.current === isOn) return
    last.current = isOn
    if (!hasMotion()) {
      scale.setValue(Number(isOn))
      opacity.setValue(Number(isOn))
    } else if (isOn) {
      Animated.spring(scale, { ...springing('press'), toValue: 1 }).start()
      Animated.timing(opacity, { ...timing('fade'), toValue: 1 }).start()
    } else {
      const fade = Animated.timing(opacity, { ...timing('fade'), toValue: 0 })
      fade.start(({ finished }) => finished && scale.setValue(0))
    }
  }, [isOn, scale, opacity])
  return { scale, opacity }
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
