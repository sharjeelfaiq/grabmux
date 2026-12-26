import { wayFrom, type Way } from '@shared/ui/way'
import { createContext, use, useEffect, useState, type ReactNode } from 'react'
import { Animated } from 'react-native'
import { hasMotion, sideOf, timing } from './motion'

/** From where the page came that is shown now. */
export const WayContext = createContext<Way | undefined>(undefined)

/** Compares the page with the one before. The first page is just there. */
export function useWay(name: string, depth: number): Way | undefined {
  const [now, setNow] = useState<{ name: string; depth: number; way?: Way }>({ name, depth })
  if (now.name === name) return now.way
  const way = wayFrom(now.depth, depth)
  setNow({ name, depth, way })
  return way
}

/** What of a page comes in, from one side and only a short way. The rest is at its place at once. */
export function MovingPage({ children }: { children: ReactNode }) {
  const way = use(WayContext)
  const [progress] = useState(() => new Animated.Value(way && hasMotion() ? 0 : 1))
  const [from] = useState(() => sideOf(way))
  useEffect(() => {
    Animated.timing(progress, { toValue: 1, ...timing('long', 'comes') }).start()
  }, [progress])
  const translateX = progress.interpolate({ inputRange: [0, 1], outputRange: [from, 0] })
  return (
    <Animated.View style={{ flex: 1, opacity: progress, transform: [{ translateX }] }}>
      {children}
    </Animated.View>
  )
}

/** Only fades in, for what lies neither deeper nor on the way back. */
export function Appearing({ children }: { children: ReactNode }) {
  const [opacity] = useState(() => new Animated.Value(hasMotion() ? 0 : 1))
  useEffect(() => {
    Animated.timing(opacity, { toValue: 1, ...timing('short') }).start()
  }, [opacity])
  return <Animated.View style={{ opacity }}>{children}</Animated.View>
}
