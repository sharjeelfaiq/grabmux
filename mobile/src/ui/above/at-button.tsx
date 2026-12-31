import type { Way } from '@shared/ui/common/way'
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentRef,
  type ReactNode,
} from 'react'
import { Animated, ScrollView, useWindowDimensions, View, type HostInstance } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { RADIUS, useColours } from '../colours'
import { hasMotion, springing } from '../motion'
import { MovingPage, WayContext } from '../moving-page'
import { AboveWindow, Backdrop } from './dialog'

/** From this width there is room beside a button, and a panel across the screen would be far from the finger. */
export const useHasRoom = (): boolean => useWindowDimensions().width >= 600

/** Of a button in the window. */
export interface Place {
  x: number
  y: number
  width: number
  height: number
}
/** Android answers at once. */
export function placeOf(button: HostInstance | null): Place | null {
  let place: Place | null = null
  button?.measureInWindow((x, y, width, height) => (place = { x, y, width, height }))
  return place
}

/** How wide it can be, from docs/design. */
export const WIDTHS = { minWidth: 112, maxWidth: 280 }
/** Between it and its button, and between it and the edge of the window. */
const AWAY = 4
const EDGE = 8
/** Of its ground around the rows, so that it is seen on a white page too. */
const AROUND = 4

interface AtButtonProps {
  /** Where its button was when it was pressed. */
  place: Place
  label: string
  /** For a field: at least as wide. */
  isAsWide?: boolean
  /** Which way its content came, after it was another one. */
  way?: Way | undefined
  onClose: () => void
  /** What the back button does, when that is not closing. */
  onBack?: (() => void) | undefined
  children: ReactNode
}

/** Opens beside its button. The page around it stays as it is. The back button and a touch beside it close it. */
export function AtButton(props: AtButtonProps) {
  const { place, label, isAsWide, way, onClose, onBack = onClose, children } = props
  const colours = useColours()
  const insets = useSafeAreaInsets()
  const { width, height } = useWindowDimensions()
  const menu = useRef<ComponentRef<typeof View>>(null)
  const [own, setOwn] = useState(0)
  useLayoutEffect(() => menu.current?.measure((_x, _y, _width, own) => setOwn(own)), [way])
  const [scale] = useState(() => new Animated.Value(hasMotion() ? 0.8 : 1))
  useEffect(() => {
    if (hasMotion()) Animated.spring(scale, { toValue: 1, ...springing('page') }).start()
  }, [scale])
  // After the phone was turned, its button is somewhere else.
  const [first] = useState({ width, height })
  const isTurned = first.width !== width || first.height !== height
  useEffect(() => {
    if (isTurned) onClose()
  }, [isTurned, onClose])

  const top = insets.top + EDGE
  const room = height - insets.bottom - EDGE - top
  const below = place.y + place.height + AWAY
  const isBelow = below + own <= top + room || place.y - AWAY - own < top
  const isAtRight = place.x + place.width / 2 > width / 2
  const side = Math.max(EDGE, isAtRight ? width - place.x - place.width : place.x)
  return (
    <AboveWindow onBack={onBack}>
      <Backdrop isClear onPress={onClose} />
      <Animated.View
        ref={menu}
        testID="menu"
        accessibilityViewIsModal
        accessibilityLabel={label}
        style={{
          position: 'absolute',
          // Where there is room neither below nor above, it covers its button.
          top: isBelow ? Math.max(top, Math.min(below, top + room - own)) : place.y - AWAY - own,
          ...(isAtRight ? { right: side } : { left: side }),
          minWidth: isAsWide ? place.width : WIDTHS.minWidth,
          maxWidth: Math.min(
            isAsWide ? Math.max(WIDTHS.maxWidth, place.width) : WIDTHS.maxWidth,
            width - side - EDGE,
          ),
          maxHeight: room,
          padding: AROUND,
          borderRadius: RADIUS.large + AROUND,
          backgroundColor: colours.ground,
          elevation: 3,
          transform: [{ scale }],
          transformOrigin: `${isAtRight ? 'right' : 'left'} ${isBelow ? 'top' : 'bottom'}`,
        }}
      >
        <ScrollView
          // Another content begins at its top.
          key={way}
          style={{ flexGrow: 0, borderRadius: RADIUS.large }}
        >
          <WayContext value={way}>
            <MovingPage style={{ gap: 8 }}>{children}</MovingPage>
          </WayContext>
        </ScrollView>
      </Animated.View>
    </AboveWindow>
  )
}
