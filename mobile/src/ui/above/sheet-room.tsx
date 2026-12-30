import { createContext, useState, type ReactNode } from 'react'
import {
  Animated,
  StyleSheet,
  useWindowDimensions,
  View,
  type GestureResponderHandlers,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { SwipeAway } from '../../../modules/grabmux-engine/swipe-away'
import { pulling } from '../motion'
import { AboveWindow, Backdrop } from './dialog'

export const SHEET_WIDTH = 640
/** So much of the page stays in view above a sheet, and at both sides of one that is not as wide as the screen. */
const FREE = 56

/** For a sheet that comes up under a finger. Its page says how far. */
export interface SheetRise {
  /** From 0 below the edge to 1 at its place. */
  way: Animated.Value
  /** The way counts. Without it, the sheet is at its place. */
  isMoving: boolean
  /** Its place in the window. */
  onRest: (box: { x: number; y: number; width: number; height: number }) => void
  /** Android moves it down under a finger, or back. So much of it has gone. */
  onPull: (gone: number) => void
  /** A finger that touches the sheet on its way. */
  touches: GestureResponderHandlers
  /** Lies over the sheet and goes along with it. What is in the sheet comes only in the second half of the way. */
  cover?: ReactNode
}

/** What the phone has to know of the sheet that is open. */
export interface Leave {
  onClose: () => void
  /** What the back button of the phone does, when that is not closing. */
  onBack?: (() => void) | undefined
  /** How many steps lead to it from the first sheet. */
  depth?: number | undefined
  /** It keeps the places of an answer. The next sheet takes them at once, and is as high. */
  isWaiting?: boolean | undefined
}
type Percent = `${number}%`

/** The window of a sheet. It knows the sheet that is in it now, and how high the last one was. */
export class Room {
  private now: Leave | null = null
  private height = 0
  /** Of the window, for all sheets. */
  private space = 0
  readonly enter = (now: Leave) => void (this.now = now)
  readonly keepHeight = (height: number) => void (this.height = height)
  readonly keepSpace = (space: number) => void (this.space = space)
  /** Null before the first sheet. */
  readonly last = () => {
    if (!this.now) return null
    return { height: this.height, depth: depthOf(this.now), isWaiting: this.now.isWaiting === true }
  }
  /** After one that waited, the next sheet has as much of the window. A keyboard makes both smaller. */
  readonly kept = (): Percent | undefined =>
    this.now?.isWaiting && this.space > 0
      ? `${Math.min(100, (this.height / this.space) * 100)}%`
      : undefined
  readonly close = () => this.now?.onClose()
  readonly back = () => (this.now?.onBack ?? this.close)()
}
/** A sheet that goes back to another one is a step. */
export const depthOf = ({ onBack, depth = onBack ? 1 : 0 }: Leave) => depth
export const RoomContext = createContext<Room | null>(null)

/** Keeps one window open while the sheets in it take each other's place. */
export function SheetRoom({ children, rise }: { children: ReactNode; rise?: SheetRise }) {
  const [room] = useState(() => new Room())
  const insets = useSafeAreaInsets()
  const side = useWindowDimensions().width > SHEET_WIDTH ? FREE : 0
  const top = Math.max(insets.top + 24, FREE)
  const [round, setRound] = useState(0)
  const pullAway = () => {
    room.close()
    // Something that is still open has to be seen again.
    setRound(round + 1)
  }
  return (
    <AboveWindow onBack={room.back}>
      <SwipeAway
        testID="room"
        style={{ flex: 1 }}
        isOn={!rise?.isMoving}
        isDown
        rises={!rise}
        round={round}
        {...pulling()}
        onAway={pullAway}
        {...(rise && {
          tellsPull: true,
          onPull: ({ nativeEvent }) => rise.onPull(nativeEvent.gone),
        })}
      >
        <View collapsable={false} style={StyleSheet.absoluteFill}>
          <Animated.View style={[StyleSheet.absoluteFill, rise?.isMoving && { opacity: rise.way }]}>
            <Backdrop onPress={room.close} />
          </Animated.View>
        </View>
        <View
          collapsable={false}
          pointerEvents="box-none"
          onLayout={({ nativeEvent }) => room.keepSpace(nativeEvent.layout.height - top)}
          style={[
            StyleSheet.absoluteFill,
            {
              justifyContent: 'flex-end',
              alignItems: 'center',
              paddingTop: top,
              paddingLeft: insets.left + side,
              paddingRight: insets.right + side,
            },
          ]}
        >
          <RoomContext value={room}>{children}</RoomContext>
        </View>
      </SwipeAway>
    </AboveWindow>
  )
}
