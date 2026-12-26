import { wayFrom } from '@shared/ui/way'
import {
  createContext,
  use,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentRef,
  type ReactElement,
  type ReactNode,
} from 'react'
import { Animated, ScrollView, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { RADIUS, useColours } from './colours'
import { AboveWindow, Backdrop } from './dialog'
import { hasMotion, sideOf, timing } from './motion'
import { Heading } from './text'

interface SheetProps {
  /** Names it for screen readers. */
  label: string
  onClose: () => void
  /** What the back button of the phone does, when that is not closing. */
  onBack?: () => void
  children?: ReactNode
  /** Scrolls by itself, in place of the children. For a list that can be very long. */
  list?: ReactElement
  /** Stays in view while the rest scrolls. */
  footer?: ReactNode
}

type Leave = Pick<SheetProps, 'onClose' | 'onBack'>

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
const depthOf = ({ onBack }: Leave) => (onBack ? 1 : 0)
const RoomContext = createContext<Room | null>(null)

/** Keeps one window open while the sheets in it take each other's place. */
export function SheetRoom({ children }: { children: ReactNode }) {
  const [room] = useState(() => new Room())
  const insets = useSafeAreaInsets()
  return (
    <AboveWindow onBack={room.back}>
      <View
        style={{
          flex: 1,
          justifyContent: 'flex-end',
          alignItems: 'center',
          paddingTop: insets.top + 24,
          paddingLeft: insets.left,
          paddingRight: insets.right,
        }}
      >
        <Backdrop onPress={room.close} />
        <RoomContext value={room}>{children}</RoomContext>
      </View>
    </AboveWindow>
  )
}

/** Comes from the bottom, above the page that stays as it is. */
export function Sheet(props: SheetProps) {
  const isInRoom = use(RoomContext) !== null
  const sheet = <SheetInRoom {...props} />
  return isInRoom ? sheet : <SheetRoom>{sheet}</SheetRoom>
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
function useSheetMotion(room: Room, { onClose, onBack }: Leave) {
  const sheet = useRef<ComponentRef<typeof View>>(null)
  const [motion, setMotion] = useState<SheetMotion | null>(null)
  const depth = depthOf({ onClose, onBack })
  // Before anything is drawn, so that it is never seen at its end first.
  useLayoutEffect(() => {
    const last = room.last()
    sheet.current?.measure((_x, _y, _width, height) => {
      room.keepHeight(height)
      if (!height || !hasMotion()) return
      setMotion({
        translateY: new Animated.Value(last ? height - last.height : height),
        progress: new Animated.Value(last ? 0 : 1),
        from: last ? sideOf(wayFrom(last.depth, depth)) : 0,
      })
    })
  }, [room, depth])
  useLayoutEffect(() => room.enter({ onClose, onBack }), [room, onClose, onBack])
  useEffect(() => {
    if (!motion) return
    Animated.timing(motion.translateY, { toValue: 0, ...timing('long', 'comes') }).start()
    Animated.timing(motion.progress, { toValue: 1, ...timing('long', 'comes') }).start()
  }, [motion])
  return {
    sheet,
    translateY: motion?.translateY ?? 0,
    content: motion && {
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
  const { label, children, list, footer } = props
  const colours = useColours()
  const insets = useSafeAreaInsets()
  const room = use(RoomContext)!
  const { sheet, translateY, content } = useSheetMotion(room, props)
  return (
    <Animated.View
      ref={sheet}
      accessibilityViewIsModal
      accessibilityLabel={label}
      onLayout={({ nativeEvent }) => room.keepHeight(nativeEvent.layout.height)}
      style={{ width: '100%', maxWidth: 640, maxHeight: '100%', transform: [{ translateY }] }}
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
          backgroundColor: colours.card,
        }}
      />
      <View
        style={{
          flexShrink: 1,
          overflow: 'hidden',
          borderTopLeftRadius: RADIUS.sheet,
          borderTopRightRadius: RADIUS.sheet,
          backgroundColor: colours.card,
        }}
      >
        <Animated.View style={[{ flexShrink: 1 }, content]}>
          {/* A menu or a question that opens from this sheet has a window of its own. */}
          <RoomContext value={null}>
            {list ?? (
              <ScrollView
                style={{ flexGrow: 0, flexShrink: 1 }}
                contentContainerStyle={{
                  padding: 16,
                  paddingBottom: footer ? 16 : insets.bottom + 20,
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
                  gap: 10,
                  padding: 16,
                  paddingTop: 10,
                  paddingBottom: insets.bottom + 12,
                  borderTopWidth: 1,
                  borderTopColor: colours.border,
                }}
              >
                {footer}
              </View>
            )}
          </RoomContext>
        </Animated.View>
      </View>
    </Animated.View>
  )
}

/** The first line of a sheet, with the button that closes it. */
export const SheetTitle = ({ title, children }: { title: string; children: ReactNode }) => (
  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
    <Heading style={{ flex: 1 }}>{title}</Heading>
    {children}
  </View>
)
