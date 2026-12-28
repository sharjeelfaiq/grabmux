import {
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  startTransition,
  type ReactNode,
  type RefObject,
} from 'react'
import { View, type ViewStyle } from 'react-native'
import { useDragChoice } from './drag-choice'
import { tellList, useDragPage, useIsDragging } from './drag-page'
import { boxOf, type ShownView } from './picture-places'
import { itemAt, rowAt, rowsOf, type Grid } from './rows'
import { useRoom } from '../../ui/room'

interface LongListProps<T, K extends string> extends Grid {
  label: string
  items: readonly T[]
  keyOf: (item: T) => K
  /** Those of one kind are as high as each other, except for some. */
  sortOf: (item: T, index: number) => string
  /** How high one of a kind should be, for as long as none was drawn. */
  heightOf: (kind: string) => number
  /** Beside the handle, while this one is the first in view. */
  wordsOf?: (item: T) => string | null
  chosen: () => ReadonlySet<K>
  choose: (chosen: ReadonlySet<K>) => void
  draw: (item: T, hold: (key: K) => void, index: number) => ReactNode
  /** So much room is beside the tiles, which the first one takes if it stands alone. */
  edge: number
  /** Between two tiles, on both sides of each. */
  between: number
}

/**
 * Pictures in rows, of which only those near the screen are drawn, so that thousands take no more memory than some.
 * It is no FlatList, because that puts each row into a part of its own, and then no picture could glide from the end
 * of one row to the beginning of the next. It draws one screen above and below the shown one, and room in place of
 * the others.
 */
export function LongList<T, K extends string>(props: LongListProps<T, K>) {
  const { label, items, keyOf, sortOf, heightOf, wordsOf, chosen, choose, draw } = props
  const { columns, gap, hasLead, edge, between } = props
  const page = useDragPage()
  const window = useRoom()
  const list = useRef<ShownView>(null)
  const [spots] = useState(() => new Map<string, RefObject<ShownView | null>>())
  /** The rows that were seen last are as high as they were, and not as high as they should be. */
  const [heights, setHeights] = useState<ReadonlyMap<string, number>>(new Map())
  const layout = `${window.width} ${window.fontScale} ${columns}`
  const rowsWith = (heights: ReadonlyMap<string, number>) =>
    rowsOf(
      items.map((item, index) => {
        const kind = sortOf(item, index)
        const own = heights.get(`${layout} ${keyOf(item)}`)
        return own ?? heights.get(`${layout} ${kind}`) ?? heightOf(kind)
      }),
      { columns, gap, hasLead },
    )
  // Only what changes a row counts, and not the functions, which are new each time.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const rows = useMemo(() => rowsWith(heights), [items, heights, layout, gap, hasLead])

  /** The place in the rows around which they are drawn. */
  const [middle, setMiddle] = useState(() => page?.place.y ?? 0)
  /**
   * By so much less room stands above the drawn rows than the rows there need. It keeps those in view where they are
   * when one above them turns out to be higher than it should be.
   */
  const [less, setLess] = useState(0)
  const end = rows.at(-1)
  const length = end ? end.top + end.height : 0
  // The list may have become shorter, for example with a filter.
  const seen = Math.min(middle, Math.max(length - window.height, 0))
  const first = rowAt(rows, seen - window.height)
  const last = rowAt(rows, seen + 2 * window.height)
  const [from, to] = [rows[first]?.from ?? 0, rows[last]?.to ?? 0]
  const above = first === 0 ? 0 : Math.max(rows[first]!.top - gap - less, 0)
  const under = last < rows.length - 1 ? length - rows[last + 1]!.top : 0

  /** So far down the list the upper edge of the page is. Null while nobody sees it. */
  const seenFrom = () => {
    const [own, room] = [boxOf(list.current), boxOf(page?.scroll.current as ShownView | undefined)]
    return own && room && room.height > 0 ? room.y - own.y : null
  }
  const lookAt = (y: number) => {
    if (Math.abs(y - middle) < window.height / 2) return
    // The handle goes faster than anything can be drawn. Then only the place counts where it comes to rest.
    if (useIsDragging.getState()) startTransition(() => setMiddle(y))
    else setMiddle(y)
  }
  const look = useEffectEvent(() => {
    const y = seenFrom()
    if (y !== null) lookAt(y + less)
  })
  useEffect(() => page?.hear(() => look()), [page])

  const scrollBy = (by: number) =>
    page?.scroll.current?.scrollTo({ y: page.place.y + by, animated: false })
  const measure = useEffectEvent(() => {
    // Null for a page that has just come. Its pictures have their heights already, and it was left with these.
    const y = seenFrom()
    const next = new Map(heights)
    items.slice(from, to).forEach((item, index) => {
      const height = boxOf(spots.get(keyOf(item))?.current)?.height
      if (!height) return
      const kind = `${layout} ${sortOf(item, from + index)}`
      if (!next.has(kind)) next.set(kind, height)
      const own = `${layout} ${keyOf(item)}`
      const before = next.get(own) ?? next.get(kind)!
      if (Math.abs(before - height) > 0.5) next.set(own, height)
    })
    const isSame =
      next.size === heights.size && [...next].every(([key, one]) => heights.get(key) === one)
    if (!isSame) setHeights(next)
    if (y === null) return
    const at = rowAt(rows, y + less)
    const moved = isSame ? 0 : (rowsWith(next)[at]?.top ?? 0) - (rows[at]?.top ?? 0)
    if (first > 0) return moved === 0 ? undefined : setLess(less + moved)
    // Nothing stands above them any more that could be smaller.
    if (less !== 0) setLess(0)
    if (less + moved !== 0 && at > 0) scrollBy(less + moved)
  })
  // Only what was drawn has a height, and it has to be right before anybody sees it.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useLayoutEffect(() => measure(), [rows, from, to])

  // After the phone was turned, the first one in view is the first one again.
  const before = useRef<{ layout: string; key: K | undefined }>({ layout, key: undefined })
  const firstInView = (y: number) => items[rows[rowAt(rows, y)]?.from ?? 0]
  const turn = useEffectEvent(() => {
    const { key } = before.current
    const y = seenFrom()
    const at = items.findIndex((item) => keyOf(item) === key)
    const row = rows.find(({ to }) => at < to)
    if (at < 0 || y === null || !row) return
    setMiddle(row.top)
    setLess(0)
    scrollBy(row.top - y)
  })
  useLayoutEffect(() => {
    if (before.current.layout !== layout) turn()
    before.current.layout = layout
  }, [layout])
  const remember = useEffectEvent(() => {
    const y = seenFrom()
    if (y === null) return
    const item = y > 0 ? firstInView(y + less) : undefined
    before.current.key = item && keyOf(item)
  })
  useEffect(() => page?.hear(() => remember()), [page])

  const about = useEffectEvent((key: string) => {
    const own = boxOf(list.current)
    const at = items.findIndex((item) => keyOf(item) === key)
    const row = rows.find(({ to }) => at < to)
    if (at < 0 || !own || !row) return null
    return { ...own, y: own.y + row.top - less, height: row.height }
  })
  const words = useEffectEvent(() => {
    const y = seenFrom()
    const item = y === null ? undefined : firstInView(y + less)
    return (item && wordsOf?.(item)) ?? null
  })
  useEffect(
    () =>
      page ? tellList(page.place, { boxOf: (key) => about(key), words: () => words() }) : undefined,
    [page],
  )

  const { hold, touches } = useDragChoice({
    ...{ list, chosen, choose },
    keys: items.map(keyOf),
    at: (x, y) => itemAt(rows, columns, x, y + less),
  })
  return (
    <View
      ref={list}
      collapsable={false}
      {...touches}
      accessibilityLabel={label}
      style={{
        ...{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start' },
        ...{ marginHorizontal: edge, rowGap: gap },
      }}
    >
      {above > 0 && <View key="above" style={{ width: '100%', height: above }} />}
      {items.slice(from, to).map((item, index) => {
        const isLead = hasLead && from + index === 0
        return (
          <Spot
            key={keyOf(item)}
            id={keyOf(item)}
            spots={spots}
            style={
              isLead
                ? { flexBasis: '100%', flexGrow: 1, marginHorizontal: -edge }
                : { width: `${100 / columns}%`, paddingHorizontal: between }
            }
          >
            {draw(item, hold, from + index)}
          </Spot>
        )
      })}
      {under > 0 && <View key="under" style={{ width: '100%', height: under }} />}
    </View>
  )
}

interface SpotProps {
  id: string
  spots: Map<string, RefObject<ShownView | null>>
  style?: ViewStyle
  children: ReactNode
}
/** One place in the list, whose height the list has to know. */
function Spot({ id, spots, style, children }: SpotProps) {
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
