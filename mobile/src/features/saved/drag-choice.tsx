import { between } from '@shared/ui/common/between'
import {
  createContext,
  use,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ComponentRef,
  type ReactNode,
  type RefObject,
} from 'react'
import { View, type NativeTouchEvent, type ScrollView, type ViewStyle } from 'react-native'
import engine from '../../../modules/grabmux-engine'
import { boxOf, type Box, type ShownView } from './picture-places'

type Scroll = RefObject<ComponentRef<typeof ScrollView> | null>

/** The page around the list, which stands still under a finger that chooses. */
interface ListPage {
  scroll: Scroll
  /** How far down it is. */
  place: { y: number }
  /** So much at its lower edge is covered. */
  below: number
  hold: (isHeld: boolean) => void
}
const PageContext = createContext<ListPage | null>(null)

interface DragPageProps extends Pick<ListPage, 'scroll' | 'place' | 'below'> {
  /** With what the scrolling part needs meanwhile. */
  children: (props: { scrollEnabled: boolean }) => ReactNode
}
export function DragPage({ scroll, place, below, children }: DragPageProps) {
  const [isHeld, hold] = useState(false)
  const page = useMemo(() => ({ scroll, place, below, hold }), [scroll, place, below])
  return <PageContext value={page}>{children({ scrollEnabled: !isHeld })}</PageContext>
}

/** So close to an edge, the list moves on by itself, in dp. */
const EDGE = 90
/** The most that it moves in one step, in dp. */
const FASTEST = 14
const STEP_MS = 16

/** The last one that a finger has reached, in the order in which they are read. */
export function spotAt(boxes: readonly Box[], x: number, y: number): number {
  const isReached = (box: Box) => box.y <= y && (box.x <= x || box.y + box.height <= y)
  return Math.max(boxes.findLastIndex(isReached), 0)
}

interface Drag<K> {
  keys: K[]
  boxes: Box[]
  from: K
  now: K
  before: ReadonlySet<K>
  /** The first one was chosen by holding it, and not taken out. */
  isAdding: boolean
  x: number
  y: number
  /** How far down the page would be if the list began at the upper edge of the window. */
  scrolled: number
  timer?: ReturnType<typeof setInterval>
}

interface DragChoiceOptions<K> {
  /** In the order of the list. */
  keys: readonly K[]
  chosen: () => ReadonlySet<K>
  choose: (chosen: ReadonlySet<K>) => void
}

/** Holding one chooses it. Dragging on takes all on the way along, and going back lets them go again. */
export function useDragChoice<K extends string>({ keys, chosen, choose }: DragChoiceOptions<K>) {
  const page = use(PageContext)
  const list = useRef<ShownView>(null)
  const [spots] = useState(() => new Map<string, RefObject<ShownView | null>>())
  const drag = useRef<Drag<K> | null>(null)
  const end = () => {
    clearInterval(drag.current?.timer)
    drag.current = null
    page?.hold(false)
  }
  useEffect(() => () => clearInterval(drag.current?.timer), [])

  const paint = (now: Drag<K>) => {
    const own = boxOf(list.current)
    if (!own) return
    const key = now.keys[spotAt(now.boxes, now.x - own.x, now.y - own.y)]
    if (key === undefined || key === now.now) return
    now.now = key
    const next = new Set(now.before)
    for (const one of between(now.keys, now.from, key)) {
      if (now.isAdding) next.add(one)
      else next.delete(one)
    }
    choose(next)
  }
  /** Faster the closer the finger is to the edge. */
  const moveOn = () => {
    const now = drag.current
    const room = boxOf(page?.scroll.current as ShownView | null)
    const own = boxOf(list.current)
    if (!now || !page || !room || !own) return
    const above = room.y + EDGE - now.y
    const under = now.y - (room.y + room.height - page.below - EDGE)
    const share = Math.min(Math.max(above, under, 0) / EDGE, 1)
    if (share === 0) return
    const by = Math.ceil(share * FASTEST) * (above > under ? -1 : 1)
    page.scroll.current?.scrollTo({ y: Math.max(now.scrolled - own.y + by, 0), animated: false })
    paint(now)
  }

  return {
    list,
    spots,
    hold: (key: K) => {
      engine.feel('hold')
      const before = chosen()
      const isAdding = !before.has(key)
      const first = new Set(before)
      if (isAdding) first.add(key)
      else first.delete(key)
      choose(first)
      const own = boxOf(list.current)
      if (!own || !page) return
      const seen = keys.flatMap((one) => {
        const box = boxOf(spots.get(one)?.current)
        return box ? { one, box: { ...box, x: box.x - own.x, y: box.y - own.y } } : []
      })
      drag.current = {
        ...{ keys: seen.map(({ one }) => one), boxes: seen.map(({ box }) => box) },
        ...{ from: key, now: key, before, isAdding, x: 0, y: 0 },
        scrolled: page.place.y + own.y,
      }
      page.hold(true)
    },
    touches: {
      onTouchMove: ({ nativeEvent }: { nativeEvent: NativeTouchEvent }) => {
        const now = drag.current
        if (!now) return
        now.x = nativeEvent.pageX
        now.y = nativeEvent.pageY
        now.timer ??= setInterval(moveOn, STEP_MS)
        paint(now)
      },
      onTouchEnd: end,
      onTouchCancel: end,
    },
  }
}

interface SpotProps {
  id: string
  spots: Map<string, RefObject<ShownView | null>>
  style?: ViewStyle
  children: ReactNode
}
/** One place in the list that a finger can reach. */
export function Spot({ id, spots, style, children }: SpotProps) {
  const view = useRef<ShownView>(null)
  useLayoutEffect(() => {
    spots.set(id, view)
    return () => void spots.delete(id)
  }, [spots, id])
  return (
    <View ref={view} testID={`spot ${id}`} collapsable={false} style={style}>
      {children}
    </View>
  )
}
