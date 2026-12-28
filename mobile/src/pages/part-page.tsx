import { use, useEffect, useEffectEvent, useRef, useState, type ReactNode } from 'react'
import { Animated, ScrollView, type NativeScrollEvent, type ScrollViewProps } from 'react-native'
import { useSeenGround } from '../features/app/title-ground'
import { PartButtons, PartTitle } from '../features/app/top-bar'
import { useDragPage, useIsDragging } from '../features/saved/drag-page'
import { DragPage } from '../features/saved/list-page'
import { useTitleGround } from '../ui/colours'
import { hasMotion, springing, timing } from '../ui/motion'
import { IsCovered } from '../ui/moving-page'
import { RAIL_WIDTH, useWindowShape } from '../ui/room'
import { useScreenReader } from '../ui/screen-reader'
import { Heading } from '../ui/text'
import { useBarSpace } from './bar/lines'
import type { useScrollPlace } from './scroll-place'
import { START, TITLE, titleAt, type TitleWay } from './title-way'

interface PartPageProps extends Pick<ScrollViewProps, 'keyboardShouldPersistTaps'> {
  /** As the bar calls it. */
  name: string
  title: string
  scroll: ReturnType<typeof useScrollPlace>
  /** How far down the user was before they opened another part. */
  place: { y: number }
  /** Between its parts. */
  gap?: number
  children: ReactNode
}

/** One of the parts beside each other. Its title scrolls with it. */
export function PartPage(props: PartPageProps) {
  const { name, title, scroll, place, gap, children, keyboardShouldPersistTaps } = props
  const below = useBarSpace()
  return (
    <DragPage {...{ name, scroll, place, below }} above={TITLE}>
      {(scrolling) => (
        <>
          {/* A screen reader finds it first, as it is seen. */}
          <LowTitle title={title} />
          <ScrollView
            {...scrolling}
            keyboardShouldPersistTaps={keyboardShouldPersistTaps}
            style={{ flex: 1 }}
            contentContainerStyle={{ paddingBottom: below, gap }}
          >
            <PartTitle title={title} />
            {children}
          </ScrollView>
        </>
      )}
    </DragPage>
  )
}

/**
 * The name of the part with Search and Settings, for somebody who is far down. It comes with a little way up, goes
 * with a little way down, and gives its place to the large title at the beginning of the page.
 */
function LowTitle({ title }: { title: string }) {
  const page = useDragPage()
  const isCovered = use(IsCovered)
  const isDragging = useIsDragging()
  const isRead = useScreenReader()
  const way = useRef<TitleWay>(START)
  const [wanted, setWanted] = useState<TitleWay['title']>('away')
  const [isDown, setIsDown] = useState(false)
  const follow = useEffectEvent(({ contentOffset: { y } }: NativeScrollEvent) => {
    setIsDown(y > TITLE)
    // Behind another page, the list only looks for its place.
    way.current = isCovered || isDragging ? { title: 'away', turn: y } : titleAt(way.current, y)
    setWanted(way.current.title)
  })
  useEffect(() => page?.hear((news) => follow(news)), [page])
  const shown = isRead && isDown ? 'low' : wanted
  // The column with the parts keeps the ground of the page.
  useSeenGround(shown === 'low', useWindowShape().hasRail ? RAIL_WIDTH : 0)
  const [isThere, setIsThere] = useState(false)
  if (shown === 'low' && !isThere) setIsThere(true)
  return isThere && <LowLine title={title} shown={shown} onGone={() => setIsThere(false)} />
}

interface LowLineProps {
  title: string
  shown: TitleWay['title']
  onGone: () => void
}
function LowLine({ title, shown, onGone }: LowLineProps) {
  const [place] = useState(() => new Animated.Value(-TITLE))
  const [opacity] = useState(() => new Animated.Value(1))
  const go = useEffectEvent((leaves: Animated.CompositeAnimation) => {
    if (hasMotion()) leaves.start(({ finished }) => finished && onGone())
    else onGone()
  })
  useEffect(() => {
    if (shown === 'away') {
      go(Animated.timing(place, { ...timing('short', 'moves'), toValue: -TITLE }))
    } else if (shown === 'ends') {
      go(Animated.timing(opacity, { ...timing('fade'), toValue: 0 }))
    } else {
      opacity.setValue(1)
      if (hasMotion()) Animated.spring(place, { ...springing('page'), toValue: 0 }).start()
      else place.setValue(0)
    }
  }, [shown, place, opacity])
  return (
    <Animated.View
      testID="low-title"
      style={{
        ...{ position: 'absolute', zIndex: 1, top: 0, left: 0, right: 0, minHeight: TITLE },
        ...{ flexDirection: 'row', alignItems: 'center', paddingLeft: 20, paddingRight: 8 },
        ...{ backgroundColor: useTitleGround(), opacity, transform: [{ translateY: place }] },
      }}
    >
      <Heading size="page" beside={28 + 2 * 48} style={{ flex: 1 }} numberOfLines={1}>
        {title}
      </Heading>
      <PartButtons />
    </Animated.View>
  )
}
