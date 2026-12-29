import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from 'react'
import type { useHistoryList } from '@shared/ui/saved/history-list'
import { useWatchStore } from '@shared/ui/watch/watch-store'

interface Shape {
  columns: number
  /** Of a row, with the gap below it. */
  height: number
  gap: number
  /** The first one stands in the first two rows, and in two columns of them. */
  isLarge: boolean
}
/** Until the tiles were seen once. More rows than any window has. */
const UNKNOWN: Shape = { columns: 6, height: 240, gap: 24, isLarge: false }

/** What was known before the user opened another part. */
const before = { shape: UNKNOWN, seen: 0, watched: null as number | null }

/** The number of the first tile in this row. */
const startOf = (row: number, { columns, isLarge }: Shape): number =>
  isLarge ? (row < 2 ? 0 : 1 + 2 * (columns - 2) + (row - 2) * columns) : row * columns
const rowOf = (tile: number, { columns, isLarge }: Shape): number => {
  const small = isLarge ? 1 + 2 * (columns - 2) : 0
  if (tile < small) return 0
  return Math.floor((tile - small) / columns) + (isLarge ? 2 : 0)
}

/** How the tiles stand now. Null while there are none that could say it. */
function shapeOf(list: Element): Shape | null {
  const { gridTemplateColumns, rowGap } = getComputedStyle(list)
  const tiles = [...list.querySelectorAll(':scope > [aria-posinset]')]
  const [first] = tiles
  if (!first) return null
  const columns = gridTemplateColumns.split(' ').length
  const isFirst = first.getAttribute('aria-posinset') === '1'
  const isLarge = isFirst
    ? getComputedStyle(first).gridColumnEnd === 'span 2'
    : before.shape.isLarge && columns === before.shape.columns
  // Some are higher, for example because their file is missing. All others are as high as each other.
  const heights = tiles.slice(isFirst && tiles.length > 1 ? 1 : 0).map((one) => one.clientHeight)
  const gap = parseFloat(rowGap) || 0
  return { columns, height: Math.min(...heights) + gap, gap, isLarge }
}

/**
 * Which of the saved videos are drawn: those in view and one screen above and below them, so that thousands are as
 * quick as some. In place of the others stands as much room as they need, so the scroll bar is right from the
 * beginning and goes to any of them.
 */
export function useDrawnTiles(entries: ReturnType<typeof useHistoryList>['entries']) {
  const last = useWatchStore((state) => state.last)
  const [shape, setShape] = useState(before.shape)
  const [seen, setSeen] = useState(() => {
    if (last === null || last === before.watched) return before.seen
    // The page goes to the video that was watched, also after the user went on to one far away.
    const at = entries.findIndex(({ kind, item }) => kind === 'saved' && item.id === last)
    const top = rowOf(at, before.shape) * before.shape.height
    const isInView = at < 0 || (top >= before.seen && top < before.seen + innerHeight / 2)
    return isInView ? before.seen : top
  })
  const below = useRef<HTMLDivElement>(null)
  /** The video at the upper edge, and how much of its row is above it. It stays there when the window changes. */
  const kept = useRef<{ tile: number; share: number } | null>(null)
  const goTo = useRef<number | null>(null)
  /** Where a new size has led, which is no choice of the user. */
  const goneTo = useRef<number | null>(null)
  useEffect(() => void (before.watched = last), [last])

  const { height, gap } = shape
  const rows = Math.max(rowOf(entries.length - 1, shape) + 1, shape.isLarge ? 2 : 0)
  // The list may have become shorter, for example with a filter.
  const top = Math.min(seen, Math.max(rows * height - innerHeight, 0))
  const first = Math.max(Math.floor((top - innerHeight) / height), 0)
  // The large one needs both of its rows.
  const from = shape.isLarge && first < 2 ? 0 : first
  const to = Math.min(Math.ceil((top + 2 * innerHeight) / height), rows)

  const look = useEffectEvent((why?: 'scroll' | 'resize') => {
    const list = below.current?.previousElementSibling
    const page = below.current?.closest('main')
    if (!list || !page) return
    const next = shapeOf(list)
    const isNew =
      next !== null &&
      (Object.keys(next) as (keyof Shape)[]).some((key) => next[key] !== shape[key])
    const now = page.getBoundingClientRect().top - list.getBoundingClientRect().top
    if (isNew) {
      before.shape = next
      setShape(next)
      // In a window of another width, the same video stands in another row.
      if (why === 'resize' && kept.current) {
        const { tile, share } = kept.current
        const place = (rowOf(tile, next) + share) * next.height
        goTo.current = place
        before.seen = place
        return setSeen(place)
      }
    }
    if (why === 'scroll' && !isNew && page.scrollTop !== goneTo.current) {
      const row = Math.max(now, 0) / height
      kept.current =
        now > 0 ? { tile: startOf(Math.floor(row), shape), share: row - Math.floor(row) } : null
    }
    before.seen = now
    if (Math.abs(now - seen) > innerHeight / 2) setSeen(now)
  })
  useLayoutEffect(() => {
    const list = below.current?.previousElementSibling
    const page = below.current?.closest('main')
    if (goTo.current === null || !list || !page) return
    const now = page.getBoundingClientRect().top - list.getBoundingClientRect().top
    page.scrollTop += goTo.current - now
    goTo.current = null
    goneTo.current = page.scrollTop
  })
  useLayoutEffect(() => look(), [from, to, entries.length])
  useEffect(() => {
    const page = below.current?.closest('main')
    const change = ({ type }: Event) => look(type === 'resize' ? 'resize' : 'scroll')
    page?.addEventListener('scroll', change, { passive: true })
    window.addEventListener('resize', change)
    return () => {
      page?.removeEventListener('scroll', change)
      window.removeEventListener('resize', change)
    }
  }, [])
  return {
    from: startOf(from, shape),
    to: to < rows ? startOf(to, shape) : entries.length,
    /** Room in place of those that are not drawn. */
    above: from === 0 ? 0 : from * height - gap,
    under: (rows - to) * height,
    below,
  }
}
