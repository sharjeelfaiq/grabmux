import { useRef, useState } from 'react'
import { Animated, View, type GestureResponderEvent } from 'react-native'
import engine from '../../modules/grabmux-engine'
import { ON_PICTURE, RADIUS, TAG, useColours } from './colours'
import { useSprung } from './motion'
import { Text } from './text'

/** The sizes of Google's slider. The drawing is as high as the target of a finger, or a little less. */
export const SLIDER = { height: 48, line: 16, gap: 6, handle: { width: 4, height: 44 } } as const

/** So far from the middle of a handle the line goes on. */
export const AWAY = SLIDER.handle.width / 2 + SLIDER.gap
/** At a handle the line has nearly straight ends, and round ones where it begins and ends. */
const [ROUND, STRAIGHT] = [SLIDER.line / 2, 2]

interface LineProps {
  from: number
  to: number
  colour: string
  isStart?: boolean
  isEnd?: boolean
}

/** A piece of the line, before, between or after its handles. */
export function Line({ from, to, colour, isStart, isEnd }: LineProps) {
  if (to <= from) return null
  const [left, right] = [isStart ? ROUND : STRAIGHT, isEnd ? ROUND : STRAIGHT]
  return (
    <View
      style={{
        ...{ position: 'absolute', left: from, width: to - from, height: SLIDER.line },
        ...{ borderTopLeftRadius: left, borderBottomLeftRadius: left },
        ...{ borderTopRightRadius: right, borderBottomRightRadius: right },
        backgroundColor: colour,
      }}
    />
  )
}

interface Wishes {
  /** The value when a finger comes, and its ends. */
  now: number
  least: number
  most: number
  perPoint: number
  /** For a line on which a press goes to its place. Otherwise the finger takes the handle along from where it is. */
  valueAt?: (x: number) => number
  /** While the finger moves. */
  change: (value: number) => void
  /** Where it was let go, or null when Android has taken the finger away. */
  end?: (value: number | null) => void
}

/** A value that follows a finger. The hand feels where it goes no further. */
export function useDragged({ now, least, most, perPoint, valueAt, change, end }: Wishes) {
  const grip = useRef({ x: 0, value: 0, last: 0 })
  const [isHeld, setIsHeld] = useState(false)
  const follow = (wanted: number) => {
    const value = Math.min(Math.max(wanted, least), most)
    if (value !== grip.current.last && (value === least || value === most)) engine.feel('step')
    grip.current.last = value
    change(value)
  }
  const letGo = (value: number | null) => {
    setIsHeld(false)
    end?.(value)
  }
  return {
    isHeld,
    touches: {
      onStartShouldSetResponder: () => true,
      // Otherwise the page or the panel would take over and scroll.
      onResponderTerminationRequest: () => false,
      onResponderGrant: ({ nativeEvent: { locationX, pageX } }: GestureResponderEvent) => {
        setIsHeld(true)
        const value = valueAt ? valueAt(locationX) : now
        grip.current = { x: pageX, value, last: value }
        if (valueAt) follow(value)
      },
      onResponderMove: ({ nativeEvent: { pageX } }: GestureResponderEvent) =>
        follow(grip.current.value + (pageX - grip.current.x) * perPoint),
      onResponderRelease: ({ nativeEvent: { pageX } }: GestureResponderEvent) => {
        const value = grip.current.value + (pageX - grip.current.x) * perPoint
        letGo(Math.min(Math.max(value, least), most))
      },
      onResponderTerminate: () => letGo(null),
    },
  }
}

/** A bar across the line. It gets thinner while a finger holds it, so more of its place is seen. */
export function Handle({ isHeld }: { isHeld: boolean }) {
  const colours = useColours()
  const scaleX = useSprung(isHeld ? 0.5 : 1)
  return (
    <Animated.View
      testID="handle"
      style={{
        ...SLIDER.handle,
        ...{ borderRadius: SLIDER.handle.width / 2, backgroundColor: colours.foreground },
        transform: [{ scaleX }],
      }}
    />
  )
}

interface ValueProps {
  /** Of what is held, from the left edge of the line. */
  place: number
  /** Of the line. */
  width: number
  isOnPicture?: boolean | undefined
  children: string
}

/** Above the finger, which covers what it holds. It stays between the ends of the line. */
export function Value({ place, width, isOnPicture = false, children }: ValueProps) {
  const colours = useColours()
  const [own, setOwn] = useState(0)
  return (
    <View
      pointerEvents="none"
      onLayout={({ nativeEvent }) => setOwn(nativeEvent.layout.width)}
      testID="value"
      style={{
        ...{ position: 'absolute', bottom: '100%', marginBottom: 4 },
        left: Math.max(Math.min(place - own / 2, width - own), 0),
        // Until its width is known, it would jump.
        opacity: own > 0 ? 1 : 0,
        ...{ paddingHorizontal: 12, paddingVertical: 2, borderRadius: RADIUS.medium },
        backgroundColor: isOnPicture ? TAG : colours.foreground,
      }}
    >
      <Text
        isBold
        numberOfLines={1}
        style={{
          color: isOnPicture ? ON_PICTURE : colours.background,
          fontVariant: ['tabular-nums'],
        }}
      >
        {children}
      </Text>
    </View>
  )
}
