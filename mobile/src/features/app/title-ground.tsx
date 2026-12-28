import { use, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import {
  Animated,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ViewStyle,
} from 'react-native'
import { create } from 'zustand'
import { useGround, useTitleGround } from '../../ui/colours'
import { hasMotion, timing } from '../../ui/motion'
import { IsCovered } from '../../ui/moving-page'

const FILL: ViewStyle = { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }

/** The ground of the title that is seen now, with the page it is on. Android's own line has it too. */
const useSeenStore = create<{ seen: { by: string; colour: string } | null }>(() => ({ seen: null }))

/** Tells it to the place behind Android's line, for as long as nothing covers the page. */
export function useSeenGround(isSeen: boolean): void {
  const by = useId()
  const colour = useTitleGround()
  const isCovered = use(IsCovered)
  useLayoutEffect(() => {
    if (!isSeen || isCovered) return
    useSeenStore.setState({ seen: { by, colour } })
    return () => useSeenStore.setState(({ seen }) => (seen?.by === by ? { seen: null } : { seen }))
  }, [by, colour, isSeen, isCovered])
}

/** Comes and goes softly, and at once with less motion. Nothing moves. */
function Tone({ colour, isShown, style }: { colour: string; isShown: boolean; style: ViewStyle }) {
  const [opacity] = useState(() => new Animated.Value(isShown ? 1 : 0))
  const last = useRef(isShown)
  useLayoutEffect(() => {
    if (last.current === isShown) return
    last.current = isShown
    const toValue = isShown ? 1 : 0
    if (hasMotion()) Animated.timing(opacity, { ...timing('fade'), toValue }).start()
    else opacity.setValue(toValue)
  }, [isShown, opacity])
  return (
    <Animated.View
      testID="title-ground"
      pointerEvents="none"
      style={{ ...style, backgroundColor: colour, opacity }}
    />
  )
}

/** Behind the clock and the signs of Android, which lie above every page. */
export function BehindAndroid({ top, left, right }: Record<'top' | 'left' | 'right', number>) {
  const ground = useGround()
  const seen = useSeenStore((state) => state.seen)
  const [last, setLast] = useState(ground)
  // Its colour stays while it goes.
  if (seen && seen.colour !== last) setLast(seen.colour)
  return (
    <Tone
      colour={seen?.colour ?? last}
      isShown={seen !== null}
      style={{ position: 'absolute', top: 0, left, right, height: top }}
    />
  )
}

interface TitledProps {
  /** What stays above the page. */
  title: ReactNode
  /** With what the scrolling part needs. */
  children: (scrolling: {
    onScroll: (event: NativeSyntheticEvent<NativeScrollEvent>) => void
    scrollEventThrottle: number
  }) => ReactNode
}
/** A title that stays while the page scrolls. It gets a ground of its own as soon as something lies below it. */
export function Titled({ title, children }: TitledProps) {
  const [isLifted, setIsLifted] = useState(false)
  useSeenGround(isLifted)
  return (
    <>
      <View>
        <Tone colour={useTitleGround()} isShown={isLifted} style={FILL} />
        {title}
      </View>
      {children({
        // Android gives parts of a dp.
        onScroll: ({ nativeEvent }) => setIsLifted(nativeEvent.contentOffset.y > 1),
        scrollEventThrottle: 16,
      })}
    </>
  )
}
