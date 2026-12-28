import { wayFrom } from '@shared/ui/common/way'
import {
  createContext,
  use,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentRef,
  type ReactElement,
  type ReactNode,
} from 'react'
import { Animated, ScrollView, StyleSheet, View, type LayoutChangeEvent } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { SwipeAway } from '../../modules/grabmux-engine/swipe-away'
import { OnGround, RADIUS, useColours } from './colours'
import { AboveWindow, Backdrop } from './dialog'
import { IconButton } from './icon'
import { hasMotion, pulling, sideOf, timing } from './motion'
import { Heading } from './text'

/** A picture goes over it, from edge to edge. */
export const SHEET_PADDING = 20
export const SHEET_WIDTH = 640

interface SheetProps {
  /** Names it for screen readers. */
  label: string
  onClose: () => void
  /** What the back button of the phone does, when that is not closing. */
  onBack?: () => void
  /** How many steps lead to it from the first sheet. */
  depth?: number
  children?: ReactNode
  /** Scrolls by itself, in place of the children. For a list that can be very long. */
  list?: ReactElement
  /** Stays in view while the rest scrolls. */
  footer?: ReactNode
  rise?: SheetRise
}

/** For a sheet that comes up under a finger. Its page says how far. */
interface SheetRise {
  /** From 0 below the edge to 1 at its place. */
  way: Animated.Value
  /** The way counts. Without it, the sheet is at its place. */
  isMoving: boolean
  /** Its place in the window. */
  onRest: (box: { x: number; y: number; width: number; height: number }) => void
  /** Android moves it down under a finger, or back. So much of it has gone. */
  onPull: (gone: number) => void
  /** Lies over the sheet and goes along with it. What is in the sheet comes only in the second half of the way. */
  cover?: ReactNode
}

type Leave = Pick<SheetProps, 'onClose' | 'onBack' | 'depth'>

/** The window of a sheet. It knows the sheet that is in it now, and how high the last one was. */
class Room {
  private now: Leave | null = null
  private height = 0
  readonly enter = (now: Leave) => void (this.now = now)
  readonly keepHeight = (height: number) => void (this.height = height)
  /** Null before the first sheet. */
  readonly last = () => this.now && { height: this.height, depth: depthOf(this.now) }
  readonly close = () => this.now?.onClose()
  readonly back = () => (this.now?.onBack ?? this.close)()
}
/** A sheet that goes back to another one is a step. */
const depthOf = ({ onBack, depth = onBack ? 1 : 0 }: Leave) => depth
const RoomContext = createContext<Room | null>(null)

/** Keeps one window open while the sheets in it take each other's place. */
export function SheetRoom({ children, rise }: { children: ReactNode; rise?: SheetRise }) {
  const [room] = useState(() => new Room())
  const insets = useSafeAreaInsets()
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
        isOn
        isDown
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
          style={[
            StyleSheet.absoluteFill,
            {
              justifyContent: 'flex-end',
              alignItems: 'center',
              paddingTop: insets.top + 24,
              paddingLeft: insets.left,
              paddingRight: insets.right,
            },
          ]}
        >
          <RoomContext value={room}>{children}</RoomContext>
        </View>
      </SwipeAway>
    </AboveWindow>
  )
}

/** Comes from the bottom, above the page that stays as it is. */
export function Sheet(props: SheetProps) {
  const isInRoom = use(RoomContext) !== null
  const sheet = <SheetInRoom {...props} />
  return isInRoom ? sheet : <SheetRoom rise={props.rise}>{sheet}</SheetRoom>
}

interface SheetMotion {
  translateY: Animated.Value
  /** Of the content, from 0 to 1. */
  progress: Animated.Value
  /** From how far sideways the content comes. */
  from: number
}

/**
 * The first sheet comes up from the edge. The next ones start as high as the one before, so that only
 * the height and the content seem to change.
 */
function useSheetMotion(room: Room, leave: Leave, rise: SheetRise | undefined) {
  const { onClose, onBack } = leave
  const sheet = useRef<ComponentRef<typeof View>>(null)
  const [motion, setMotion] = useState<SheetMotion | null>(null)
  const depth = depthOf(leave)
  const [height, setHeight] = useState(0)
  const isRising = rise !== undefined
  const rest = (box: Parameters<SheetRise['onRest']>[0]) => {
    setHeight(box.height)
    rise?.onRest(box)
  }
  const onRest = useEffectEvent(rest)
  // Before anything is drawn, so that it is never seen at its end first.
  useLayoutEffect(() => {
    const last = room.last()
    sheet.current?.measure((_x, _y, width, height, x, y) => {
      room.keepHeight(height)
      if (isRising && height) return onRest({ x, y, width, height })
      if (!height || !hasMotion()) return
      setMotion({
        translateY: new Animated.Value(last ? height - last.height : height),
        progress: new Animated.Value(last ? 0 : 1),
        from: last ? sideOf(wayFrom(last.depth, depth)) : 0,
      })
    })
  }, [room, depth, isRising])
  useLayoutEffect(() => room.enter({ onClose, onBack, depth }), [room, onClose, onBack, depth])
  useEffect(() => {
    if (!motion) return
    Animated.timing(motion.translateY, { toValue: 0, ...timing('long', 'comes') }).start()
    Animated.timing(motion.progress, { toValue: 1, ...timing('long', 'comes') }).start()
  }, [motion])
  return {
    sheet,
    /** The phone was turned, or Android had no answer before. On its way it is not at its place. */
    onLayout: ({ nativeEvent: { layout } }: LayoutChangeEvent) => {
      room.keepHeight(layout.height)
      if (!rise || (rise.isMoving && height)) return
      sheet.current?.measure(
        (_x, _y, width, height, x, y) => height && rest({ x, y, width, height }),
      )
    },
    translateY:
      rise?.isMoving && height
        ? rise.way.interpolate({ inputRange: [0, 1], outputRange: [height, 0] })
        : (motion?.translateY ?? 0),
    content: rise
      ? { opacity: rise.way.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, 0, 1] }) }
      : motion && {
          opacity: motion.progress,
          transform: [
            {
              translateX: motion.progress.interpolate({
                inputRange: [0, 1],
                outputRange: [motion.from, 0],
              }),
            },
          ],
        },
  }
}

function SheetInRoom(props: SheetProps) {
  const { label, children, list, footer, rise } = props
  const colours = useColours()
  const insets = useSafeAreaInsets()
  const room = use(RoomContext)!
  const { sheet, onLayout, translateY, content } = useSheetMotion(room, props, rise)
  // The line above the footer is there only while something is behind it.
  const [sizes, setSizes] = useState({ content: 0, shown: 0 })
  const isLong = sizes.content > sizes.shown + 1
  return (
    <Animated.View
      ref={sheet}
      accessibilityViewIsModal
      accessibilityLabel={label}
      onLayout={onLayout}
      style={{
        width: '100%',
        maxWidth: SHEET_WIDTH,
        maxHeight: '100%',
        transform: [{ translateY }],
      }}
    >
      {/* Its colour goes on below the edge, for a moment in which the last sheet was higher. */}
      <View
        style={{
          position: 'absolute',
          top: '100%',
          left: 0,
          right: 0,
          height: '100%',
          marginTop: -1,
          backgroundColor: colours.ground,
        }}
      />
      <View
        style={{
          flexShrink: 1,
          overflow: 'hidden',
          borderTopLeftRadius: RADIUS.sheet,
          borderTopRightRadius: RADIUS.sheet,
          backgroundColor: colours.ground,
        }}
      >
        <PullLine />
        <Animated.View style={[{ flexShrink: 1 }, content]}>
          {/* A menu or a question that opens from this sheet has a window of its own. */}
          <RoomContext value={null}>
            <OnGround value>
              {list ?? (
                <ScrollView
                  style={{ flexGrow: 0, flexShrink: 1 }}
                  onLayout={({ nativeEvent }) => {
                    const shown = nativeEvent.layout.height
                    setSizes((before) => ({ ...before, shown }))
                  }}
                  onContentSizeChange={(_width, content) =>
                    setSizes((before) => ({ ...before, content }))
                  }
                  contentContainerStyle={{
                    padding: SHEET_PADDING,
                    paddingTop: 12,
                    paddingBottom: footer ? 12 : insets.bottom + 20,
                    gap: 16,
                  }}
                  keyboardShouldPersistTaps="handled"
                >
                  {children}
                </ScrollView>
              )}
              {footer && (
                <View
                  style={{
                    gap: 8,
                    paddingHorizontal: SHEET_PADDING,
                    paddingTop: 8,
                    paddingBottom: insets.bottom + 12,
                    borderTopWidth: 1,
                    borderTopColor: isLong ? colours.border : 'transparent',
                  }}
                >
                  {footer}
                </View>
              )}
            </OnGround>
          </RoomContext>
        </Animated.View>
      </View>
      {rise?.cover}
    </Animated.View>
  )
}

/** Shows that the sheet can be pulled down. Its button does the same for a screen reader. */
function PullLine() {
  const colours = useColours()
  return (
    <View
      testID="pull"
      importantForAccessibility="no"
      style={{
        position: 'absolute',
        zIndex: 1,
        top: 6,
        alignSelf: 'center',
        width: 32,
        height: 4,
        borderRadius: 2,
        backgroundColor: colours.input,
      }}
    />
  )
}

interface SheetTitleProps {
  title: string
  /** For a step: goes to the one before. */
  onBack?: () => void
  onClose?: () => void
}

/** The first line of a sheet, with the button that goes back or closes it. */
export const SheetTitle = ({ title, onBack, onClose }: SheetTitleProps) => (
  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 48 }}>
    {onBack && <IconButton name="back" label="Back" onPress={onBack} style={{ marginLeft: -14 }} />}
    <Heading style={{ flex: 1 }}>{title}</Heading>
    {onClose && (
      <IconButton name="close" label="Close" onPress={onClose} style={{ marginRight: -12 }} />
    )}
  </View>
)
