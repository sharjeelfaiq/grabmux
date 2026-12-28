import { useWatchStore } from '@shared/ui/watch/watch-store'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Animated, View, type GestureResponderEvent } from 'react-native'
import { hasMotion, timing } from '../../ui/motion'
import { useFills } from './fills'
import { growth, type Size } from './size'

/** So much further apart, or closer together, two fingers have to go. Otherwise the picture goes back. */
const ENOUGH = 1.15

/** How far two fingers are apart. Null for any other number of them. */
function apartIn({ nativeEvent: { touches } }: GestureResponderEvent): number | null {
  const [one, other] = touches
  if (!one || !other || touches.length > 2) return null
  return Math.max(Math.hypot(one.pageX - other.pageX, one.pageY - other.pageY), 1)
}

/** How large the picture is, from whole to as large as the screen. It follows two fingers. */
export function usePinch(video: Size | null, screen: Size, isShown: boolean) {
  const fills = useFills(video, screen)
  const most = video ? growth(video, screen) : 1
  const size = fills ? most : 1
  const [scale] = useState(() => new Animated.Value(size))
  const last = useRef({ video, screen })
  const fingers = useRef<{ start: number; now: number; from: number } | null>(null)
  const glideTo = (size: number) => {
    if (hasMotion()) Animated.timing(scale, { ...timing('short', 'moves'), toValue: size }).start()
    else scale.setValue(size)
  }
  useEffect(() => {
    const isSame = last.current.video === video && last.current.screen === screen
    last.current = { video, screen }
    // Only what the user has chosen moves, and not a phone that was turned.
    if (isSame && hasMotion())
      Animated.timing(scale, { ...timing('short', 'moves'), toValue: size }).start()
    else scale.setValue(size)
  }, [scale, size, video, screen])

  const isPinch = (event: GestureResponderEvent) =>
    isShown && most > 1.01 && apartIn(event) !== null
  const end = () => {
    const pinch = fingers.current
    fingers.current = null
    if (!pinch) return
    const far = pinch.now / pinch.start
    const wanted = far > ENOUGH ? true : far < 1 / ENOUGH ? false : fills
    glideTo(wanted ? most : 1)
    if (wanted !== fills) useWatchStore.getState().change({ fills: wanted })
  }
  const touches = {
    // The first finger may belong to the button below. It loses it, so nothing is pressed or held.
    onStartShouldSetResponderCapture: isPinch,
    onMoveShouldSetResponderCapture: isPinch,
    onResponderGrant: (event: GestureResponderEvent) => {
      const start = apartIn(event) ?? 1
      fingers.current = { start, now: start, from: size }
      // Then Android does not take the fingers for a swipe to another video.
      return true
    },
    onResponderMove: (event: GestureResponderEvent) => {
      const pinch = fingers.current
      const now = apartIn(event)
      if (!pinch || now === null) return
      pinch.now = now
      scale.setValue(Math.min(Math.max((pinch.from * now) / pinch.start, 1), most))
    },
    // It ends with the first finger that goes. The other one means nothing any more.
    onResponderEnd: end,
    onResponderTerminationRequest: () => false,
    onResponderTerminate: end,
  }
  return { scale, touches }
}

/** The part of the page that belongs to one video. A picture that fills it is not seen beside it. */
export const PinchRoom = ({
  touches,
  children,
}: {
  touches: ReturnType<typeof usePinch>['touches']
  children: ReactNode
}) => (
  <View testID="pinch" collapsable={false} style={{ flex: 1, overflow: 'hidden' }} {...touches}>
    {children}
  </View>
)
