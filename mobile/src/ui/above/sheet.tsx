import { wayFrom } from '@shared/ui/common/way'
import {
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
import {
  Animated,
  ScrollView,
  useWindowDimensions,
  View,
  type LayoutChangeEvent,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { RADIUS, useColours } from '../colours'
import { IconButton } from '../icon'
import { hasMotion, sideOf, springing } from '../motion'
import { OwnWidth } from '../room'
import { Heading } from '../text'
import { PullLine, SHEET_PADDING } from './pull-line'
import {
  depthOf,
  RoomContext,
  SHEET_WIDTH,
  SheetRoom,
  type Leave,
  type Room,
  type SheetRise,
} from './sheet-room'

/** A footer that needs more of the height than this scrolls with the rest. */
const MOST = 0.45

/** Around what a sheet has in it. Above it is the line for pulling. */
export const SHEET_CONTENT = { padding: SHEET_PADDING, paddingTop: 4 } as const

interface SheetProps extends Leave {
  /** Names it for screen readers. */
  label: string
  children?: ReactNode
  /** Scrolls by itself, in place of the children. For a list that can be very long. */
  list?: ReactElement
  /** Stays in view while the rest scrolls. */
  footer?: ReactNode
  /** The children begin with a <TopPicture>. */
  hasTopPicture?: boolean
  rise?: SheetRise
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
  const { onClose, onBack, isWaiting } = leave
  const sheet = useRef<ComponentRef<typeof View>>(null)
  const [motion, setMotion] = useState<SheetMotion | null>(null)
  const depth = depthOf(leave)
  const [height, setHeight] = useState(0)
  const [kept] = useState(room.kept)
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
        progress: new Animated.Value(last && !last.isWaiting ? 0 : 1),
        from: last ? sideOf(wayFrom(last.depth, depth)) : 0,
      })
    })
  }, [room, depth, isRising])
  useLayoutEffect(
    () => room.enter({ onClose, onBack, depth, isWaiting }),
    [room, onClose, onBack, depth, isWaiting],
  )
  useEffect(() => {
    if (!motion) return
    Animated.spring(motion.translateY, { toValue: 0, ...springing('page') }).start()
    Animated.spring(motion.progress, { toValue: 1, ...springing('page') }).start()
  }, [motion])
  return {
    sheet,
    kept,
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
  const { label, children, list, footer, hasTopPicture, rise } = props
  const colours = useColours()
  const insets = useSafeAreaInsets()
  const room = use(RoomContext)!
  const { sheet, kept, onLayout, translateY, content } = useSheetMotion(room, props, rise)
  // With a height of its own, what is inside goes down to the footer.
  const grows = { flexGrow: kept ? 1 : 0, flexShrink: 1 }
  // The line above the footer is there only while something is behind it.
  const [sizes, setSizes] = useState({ content: 0, shown: 0 })
  const isLong = sizes.content > sizes.shown + 1
  // With large letters, the footer can need most of a small phone. Then it comes after the rest.
  const [footerHeight, setFooterHeight] = useState(0)
  const window = useWindowDimensions()
  const isPinned = footerHeight < window.height * MOST
  const measure = ({ nativeEvent }: LayoutChangeEvent) => setFooterHeight(nativeEvent.layout.height)
  return (
    <Animated.View
      ref={sheet}
      accessibilityViewIsModal
      accessibilityLabel={label}
      onLayout={onLayout}
      {...rise?.touches}
      style={{
        width: '100%',
        maxWidth: SHEET_WIDTH,
        maxHeight: '100%',
        height: kept,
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
          ...grows,
          overflow: 'hidden',
          borderTopLeftRadius: RADIUS.sheet,
          borderTopRightRadius: RADIUS.sheet,
          backgroundColor: colours.ground,
        }}
      >
        {!hasTopPicture && <PullLine />}
        <Animated.View style={[grows, content]}>
          {/* A menu or a question that opens from this sheet has a window of its own. */}
          <RoomContext value={null}>
            <OwnWidth value={Math.min(window.width, SHEET_WIDTH)}>
              {list ?? (
                <ScrollView
                  style={grows}
                  onLayout={({ nativeEvent }) => {
                    const shown = nativeEvent.layout.height
                    setSizes((before) => ({ ...before, shown }))
                  }}
                  onContentSizeChange={(_width, content) =>
                    setSizes((before) => ({ ...before, content }))
                  }
                  contentContainerStyle={{
                    ...SHEET_CONTENT,
                    ...(hasTopPicture && { paddingTop: 0 }),
                    paddingBottom: footer && isPinned ? 12 : insets.bottom + 20,
                    gap: 16,
                  }}
                  keyboardShouldPersistTaps="handled"
                >
                  {children}
                  {footer && !isPinned && (
                    <View onLayout={measure} style={{ gap: 8 }}>
                      {footer}
                    </View>
                  )}
                </ScrollView>
              )}
              {footer && (isPinned || list) && (
                <View
                  onLayout={measure}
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
            </OwnWidth>
          </RoomContext>
        </Animated.View>
      </View>
      {rise?.cover}
    </Animated.View>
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
    <Heading style={{ flex: 1, paddingVertical: 4 }}>{title}</Heading>
    {onClose && (
      <IconButton name="close" label="Close" onPress={onClose} style={{ marginRight: -12 }} />
    )}
  </View>
)
