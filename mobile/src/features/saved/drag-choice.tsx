import { between } from '@shared/ui/common/between'
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import type { NativeTouchEvent } from 'react-native'
import engine from '../../../modules/grabmux-engine'
import { scrollAtEdge, setDragging, STEP_MS, useDragPage } from './drag-page'
import { boxOf, type ShownView } from './picture-places'

interface Drag<K> {
  keys: readonly K[]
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
  list: RefObject<ShownView | null>
  /** In the order of the list. */
  keys: readonly K[]
  /** The number of the one that is there, with x as a part of the width. */
  at: (x: number, y: number) => number
  chosen: () => ReadonlySet<K>
  choose: (chosen: ReadonlySet<K>) => void
}

/** Holding one chooses it. Dragging on takes all on the way along, and going back lets them go again. */
export function useDragChoice<K extends string>(options: DragChoiceOptions<K>) {
  const { list, keys, at, chosen, choose } = options
  const page = useDragPage()
  const drag = useRef<Drag<K> | null>(null)
  // The list may change while a finger drags.
  const latest = useRef<{ at: typeof at; pickUp: (key: K) => void }>(null)
  const end = () => {
    clearInterval(drag.current?.timer)
    drag.current = null
    setDragging(false)
  }
  useEffect(() => () => clearInterval(drag.current?.timer), [])

  const paint = (now: Drag<K>) => {
    const own = boxOf(list.current)
    if (!own || !latest.current) return
    const key = now.keys[latest.current.at((now.x - own.x) / own.width, now.y - own.y)]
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

  const pickUp = (key: K) => {
    engine.feel('hold')
    const before = chosen()
    const isAdding = !before.has(key)
    const first = new Set(before)
    if (isAdding) first.add(key)
    else first.delete(key)
    choose(first)
    const own = boxOf(list.current)
    if (!own || !page) return
    drag.current = {
      ...{ keys, from: key, now: key, before, isAdding, x: 0, y: 0 },
      scrolled: page.place.y + own.y,
    }
    setDragging(true)
  }
  useLayoutEffect(() => void (latest.current = { at, pickUp }))
  // The same function each time, so that no picture is drawn again for it.
  const [hold] = useState(() => (key: K) => latest.current?.pickUp(key))

  return {
    hold,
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
