import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { Animated, View, type NativeScrollEvent } from 'react-native'
import { RADIUS, useColours } from '../../ui/colours'
import { Text } from '../../ui/text'
import { listIn, setDragging, type ListPage } from './drag-page'
import { boxOf, type ShownView } from './picture-places'

/** Less than so many screens are quickly scrolled through. */
const LONG = 4
/** Its drawing is narrower than what a finger can touch. */
const HEIGHT = 48
/** From what covers the upper and the lower edge. */
const MARGIN = 8
/** Without a move it goes away after so long. */
const STAYS_MS = 1500

/**
 * At the right edge of a long page, after a finger has begun to scroll it. Dragging it goes quickly through the page.
 * It takes only what begins on it, so Android's way back from the edge works beside it and once it has gone. A screen
 * reader has its own way through a list.
 */
export function ScrollHandle({ page, onGone }: { page: ListPage; onGone: () => void }) {
  const colours = useColours()
  const [y] = useState(() => new Animated.Value(0))
  const [isLong, setIsLong] = useState(false)
  /** Null while no finger holds it. */
  const [words, setWords] = useState<{ month: string | null } | null>(null)
  /** How far the page can go, and how far the handle. */
  const way = useRef({ page: 0, handle: 0 })
  /** Of the finger, where the handle was touched. */
  const grip = useRef<number | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const say = () => setWords({ month: listIn(page.place)?.words() ?? null })
  const wait = () => {
    clearTimeout(timer.current)
    if (grip.current === null) timer.current = setTimeout(onGone, STAYS_MS)
  }
  const move = useEffectEvent(
    ({ contentOffset, contentSize, layoutMeasurement: { height } }: NativeScrollEvent) => {
      way.current = {
        page: contentSize.height - height,
        handle: height - page.above - page.below - HEIGHT - 2 * MARGIN,
      }
      setIsLong(height > 0 && contentSize.height > LONG * height)
      wait()
      if (grip.current !== null) return say()
      const share = Math.min(Math.max(contentOffset.y / way.current.page, 0), 1)
      y.setValue(share * way.current.handle)
    },
  )
  useEffect(() => page.hear((news) => move(news)), [page])
  const begin = useEffectEvent(wait)
  useEffect(() => {
    begin()
    return () => {
      clearTimeout(timer.current)
      if (grip.current !== null) setDragging(false)
    }
  }, [])

  const letGo = () => {
    grip.current = null
    setWords(null)
    setDragging(false)
    wait()
  }
  if (!isLong) return null
  return (
    <Animated.View
      testID="scroll-handle"
      importantForAccessibility="no-hide-descendants"
      onStartShouldSetResponder={() => true}
      onResponderTerminationRequest={() => false}
      onResponderGrant={({ nativeEvent }) => {
        grip.current = nativeEvent.locationY
        setDragging(true)
        clearTimeout(timer.current)
        say()
      }}
      onResponderMove={({ nativeEvent }) => {
        const room = boxOf(page.scroll.current as ShownView | null)
        if (grip.current === null || !room) return
        const wanted = nativeEvent.pageY - grip.current - room.y - page.above - MARGIN
        const now = Math.min(Math.max(wanted, 0), way.current.handle)
        y.setValue(now)
        const share = now / way.current.handle
        page.scroll.current?.scrollTo({ y: share * way.current.page, animated: false })
      }}
      onResponderRelease={letGo}
      onResponderTerminate={letGo}
      style={{
        ...{
          position: 'absolute',
          top: page.above + MARGIN,
          right: 0,
          width: HEIGHT,
          height: HEIGHT,
        },
        ...{ alignItems: 'flex-end', justifyContent: 'center' },
        transform: [{ translateY: y }],
      }}
    >
      <View
        pointerEvents="none"
        style={{
          ...{ width: 24, height: HEIGHT, alignItems: 'center', justifyContent: 'center', gap: 4 },
          ...{ borderTopLeftRadius: RADIUS.medium, borderBottomLeftRadius: RADIUS.medium },
          backgroundColor: colours.foreground,
        }}
      >
        {[0, 1].map((line) => (
          <View key={line} style={{ width: 10, height: 2, backgroundColor: colours.background }} />
        ))}
      </View>
      {words?.month && (
        <View
          pointerEvents="none"
          style={{
            ...{ position: 'absolute', right: 64, height: HEIGHT, justifyContent: 'center' },
            ...{ paddingHorizontal: 16, borderRadius: RADIUS.medium },
            backgroundColor: colours.foreground,
          }}
        >
          <Text isBold tone="onChosen" numberOfLines={1} maxFontSizeMultiplier={1.5}>
            {words.month}
          </Text>
        </View>
      )}
    </Animated.View>
  )
}
