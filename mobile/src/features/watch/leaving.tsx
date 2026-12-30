import { useCallback, useEffect, useLayoutEffect, useState, type ReactNode } from 'react'
import { AccessibilityInfo, Animated, type ViewStyle } from 'react-native'
import { create } from 'zustand'
import { hasMotion, timing } from '../../ui/motion'
import { boxOf, type ShownView } from '../saved/picture-places'

/** So long the title and the buttons stay while a video plays, in milliseconds. */
const STAY_MS = 3000

interface Leaving {
  isShown: boolean
  /** Counts how often somebody wanted to see them, because each time the wait begins again. */
  asked: number
  /** A finger or a keyboard is on them. */
  isTouched: boolean
  hasFocus: boolean
}
const useLeaving = create<Leaving>(() => ({
  ...{ isShown: true, asked: 0, isTouched: false, hasFocus: false },
}))

/** Shows what has left, or lets it stay for longer. */
export const bringBack = (): void =>
  useLeaving.setState(({ asked }) => ({ isShown: true, asked: asked + 1 }))

/** What can leave, and where it is on the screen. */
const places = new Set<ShownView>()

/** A touch there brings back what has left, in place of what it does everywhere else. */
export function isWhereTheyWere(x: number, y: number): boolean {
  if (useLeaving.getState().isShown) return false
  return [...places].some((view) => {
    const box = boxOf(view)
    return box && x >= box.x && x <= box.x + box.width && y >= box.y && y <= box.y + box.height
  })
}

/** Lets them leave after a while, unless something else needs them. */
export function useLeavingSoon(isNeeded: boolean): void {
  const { isShown, asked, isTouched, hasFocus } = useLeaving()
  // Another video has come.
  useLayoutEffect(() => {
    useLeaving.setState({ isTouched: false, hasFocus: false })
    bringBack()
  }, [])
  useEffect(() => {
    if (isNeeded) return bringBack()
  }, [isNeeded])
  const stays = isNeeded || isTouched || hasFocus || !isShown
  useEffect(() => {
    if (stays) return
    let timer: ReturnType<typeof setTimeout> | undefined
    let isOver = false
    // Somebody can have asked Android for more time to act.
    void AccessibilityInfo.getRecommendedTimeoutMillis(STAY_MS).then((ms) => {
      if (isOver) return
      timer = setTimeout(() => useLeaving.setState({ isShown: false }), Math.max(ms, STAY_MS))
    })
    return () => {
      isOver = true
      clearTimeout(timer)
    }
  }, [stays, asked])
}

/** A part of what lies above a video. It leaves while the video plays, and keeps its place. */
export function Leaves({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  const isShown = useLeaving((state) => state.isShown)
  const [opacity] = useState(() => new Animated.Value(1))
  useEffect(() => {
    const toValue = isShown ? 1 : 0
    if (hasMotion()) {
      Animated.timing(opacity, { ...timing(isShown ? 'fade' : 'short'), toValue }).start()
    } else opacity.setValue(toValue)
  }, [isShown, opacity])
  const keep = useCallback((view: ShownView | null) => {
    if (!view) return
    places.add(view)
    return () => void places.delete(view)
  }, [])
  const touch = (isTouched: boolean) => () => useLeaving.setState({ isTouched })
  return (
    <Animated.View
      ref={keep}
      testID="leaves"
      collapsable={false}
      // Between buttons without a ground, a touch reaches the video.
      pointerEvents={!isShown ? 'none' : style?.backgroundColor ? 'auto' : 'box-none'}
      onTouchStart={touch(true)}
      onTouchEnd={touch(false)}
      onTouchCancel={touch(false)}
      // Only a keyboard gives it to a button. Then it is seen where that is.
      onFocus={() => {
        useLeaving.setState({ hasFocus: true })
        bringBack()
      }}
      onBlur={() => useLeaving.setState({ hasFocus: false })}
      style={[style, { opacity }]}
    >
      {children}
    </Animated.View>
  )
}
