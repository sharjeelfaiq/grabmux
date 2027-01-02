import { wayFrom, type Way } from '@shared/ui/common/way'
import { createContext, use, useLayoutEffect, useState, type ReactNode } from 'react'
import { Animated, type ViewStyle } from 'react-native'
import { hasMotion, sideOf, springing } from './motion'

/** From where the page came that is shown now. */
export const WayContext = createContext<Way | undefined>(undefined)

/** Its name in the stack of pages. */
export const PageName = createContext('')

/** For what is on a page that lies below another one. */
export const IsCovered = createContext(false)

/** Compares the page with the one before. The first page is just there. */
export function useWay(name: string, depth: number): Way | undefined {
  const [now, setNow] = useState<{ name: string; depth: number; way?: Way }>({ name, depth })
  if (now.name === name) return now.way
  const way = wayFrom(now.depth, depth)
  setNow({ name, depth, way })
  return way
}

interface MovingPageProps {
  /** For something smaller than a page. */
  style?: ViewStyle
  children: ReactNode
}

/**
 * What of a page comes in, from one side and only a short way. The rest is at its place at once. A page that was
 * below another one comes in again when that one is gone.
 */
export function MovingPage({ style = { flex: 1 }, children }: MovingPageProps) {
  const way = use(WayContext)
  const [progress] = useState(() => new Animated.Value(way && hasMotion() ? 0 : 1))
  useLayoutEffect(() => {
    if (!way || !hasMotion()) return progress.setValue(1)
    progress.setValue(0)
    const comes = Animated.spring(progress, { toValue: 1, ...springing('page') })
    comes.start()
    return () => comes.stop()
  }, [progress, way])
  const translateX = progress.interpolate({ inputRange: [0, 1], outputRange: [sideOf(way), 0] })
  return (
    <Animated.View style={{ ...style, opacity: progress, transform: [{ translateX }] }}>
      {children}
    </Animated.View>
  )
}
