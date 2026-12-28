import { useEffect, useEffectEvent, useMemo, useState, type ReactNode } from 'react'
import { View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native'
import { hasMotion } from '../../ui/motion'
import { PageContext, useIsDragging, type ListPage } from './drag-page'
import { boxOf, type ShownView } from './picture-places'
import { ScrollHandle } from './scroll-handle'

type ScrollNews = NativeSyntheticEvent<NativeScrollEvent>

/** What the pages that are on the screen do when somebody wants to see their beginning. */
const tops = new Map<string, () => void>()
export const goToTop = (name: string): void => tops.get(name)?.()

interface DragPageProps extends Pick<ListPage, 'place' | 'above' | 'below'> {
  /** As the bar calls it. */
  name: string
  scroll: { ref: ListPage['scroll']; onScroll: (event: ScrollNews) => void }
  /** With what the scrolling part needs. */
  children: (
    props: DragPageProps['scroll'] & {
      testID: string
      scrollEnabled: boolean
      scrollEventThrottle: number
      onScrollBeginDrag: () => void
    },
  ) => ReactNode
}
export function DragPage({ name, scroll, place, above, below, children }: DragPageProps) {
  const isDragging = useIsDragging()
  const [listeners] = useState(() => new Set<(news: NativeScrollEvent) => void>())
  const [isByHand, setIsByHand] = useState(false)
  const page = useMemo(
    (): ListPage => ({
      ...{ scroll: scroll.ref, place, above, below },
      hear: (listen) => {
        listeners.add(listen)
        return () => void listeners.delete(listen)
      },
    }),
    [scroll.ref, place, above, below, listeners],
  )
  const top = useEffectEvent(() => {
    const view = scroll.ref.current
    const room = boxOf(view as ShownView | null)?.height ?? 0
    // Nobody can follow a long way with the eyes, so only its end is seen.
    if (hasMotion() && place.y > 2 * room) view?.scrollTo({ y: 2 * room, animated: false })
    view?.scrollTo({ y: 0, animated: hasMotion() })
  })
  useEffect(() => {
    tops.set(name, () => top())
    return () => void tops.delete(name)
  }, [name])
  return (
    <PageContext value={page}>
      <View style={{ flex: 1, overflow: 'hidden' }}>
        {children({
          testID: `page ${name}`,
          ref: scroll.ref,
          scrollEnabled: !isDragging,
          scrollEventThrottle: 16,
          onScroll: (event) => {
            scroll.onScroll(event)
            for (const listen of listeners) listen(event.nativeEvent)
          },
          onScrollBeginDrag: () => setIsByHand(true),
        })}
        {isByHand && <ScrollHandle page={page} onGone={() => setIsByHand(false)} />}
      </View>
    </PageContext>
  )
}
