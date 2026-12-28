import { between } from '@shared/ui/common/between'
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { View, type NativeTouchEvent, type ViewStyle } from 'react-native'
import engine from '../../../modules/grabmux-engine'
import { scrollAtEdge, setDragging, STEP_MS, useDragPage } from './drag-page'
import { boxOf, type Box, type ShownView } from './picture-places'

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
  const page = useDragPage()
  const list = useRef<ShownView>(null)
  const [spots] = useState(() => new Map<string, RefObject<ShownView | null>>())
  const drag = useRef<Drag<K> | null>(null)
  const end = () => {
    clearInterval(drag.current?.timer)
    drag.current = null
    setDragging(false)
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
  const moveOn = () => {
    const now = drag.current
    const own = boxOf(list.current)
    if (now && page && own && scrollAtEdge(page, own.y, now)) paint(now)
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
      setDragging(true)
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
