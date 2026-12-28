import {
  createContext,
  use,
  useMemo,
  type ComponentRef,
  type ReactNode,
  type RefObject,
} from 'react'
import type { ScrollView } from 'react-native'
import { create } from 'zustand'
import { boxOf, type ShownView } from './picture-places'

/** The page around a list, which stands still under a finger that drags. */
interface ListPage {
  scroll: RefObject<ComponentRef<typeof ScrollView> | null>
  /** How far down it is. */
  place: { y: number }
  /** So much at its lower edge is covered. */
  below: number
}
const PageContext = createContext<ListPage | null>(null)
export const useDragPage = () => use(PageContext)

/** A finger drags something in a list. Then neither the page nor the parts beside each other move. */
export const useIsDragging = create(() => false)
export const setDragging = (isDragging: boolean) => useIsDragging.setState(isDragging, true)

interface DragPageProps extends ListPage {
  /** With what the scrolling part needs meanwhile. */
  children: (props: { scrollEnabled: boolean }) => ReactNode
}
export function DragPage({ scroll, place, below, children }: DragPageProps) {
  const isDragging = useIsDragging()
  const page = useMemo(() => ({ scroll, place, below }), [scroll, place, below])
  return <PageContext value={page}>{children({ scrollEnabled: !isDragging })}</PageContext>
}

/** So close to an edge, the list moves on by itself, in dp. */
const EDGE = 90
/** The most that it moves in one step, in dp. */
const FASTEST = 14
export const STEP_MS = 16

interface Finger {
  y: number
  /** How far down the page would be if the list began at the upper edge of the window. */
  scrolled: number
}
/** Moves the page on, faster the closer the finger is to the edge. False if it is not close to one. */
export function scrollAtEdge(page: ListPage, listY: number, { y, scrolled }: Finger): boolean {
  const room = boxOf(page.scroll.current as ShownView | null)
  if (!room) return false
  const above = room.y + EDGE - y
  const under = y - (room.y + room.height - page.below - EDGE)
  const share = Math.min(Math.max(above, under, 0) / EDGE, 1)
  if (share === 0) return false
  const by = Math.ceil(share * FASTEST) * (above > under ? -1 : 1)
  page.scroll.current?.scrollTo({ y: Math.max(scrolled - listY + by, 0), animated: false })
  return true
}
