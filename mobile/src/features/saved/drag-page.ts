import { createContext, use, type ComponentRef, type RefObject } from 'react'
import type { NativeScrollEvent, ScrollView } from 'react-native'
import { create } from 'zustand'
import { boxOf, type Box, type ShownView } from './picture-places'

/** The page around a list, which stands still under a finger that drags. */
export interface ListPage {
  scroll: RefObject<ComponentRef<typeof ScrollView> | null>
  /** How far down it is. */
  place: { y: number }
  /** So much at its upper and at its lower edge is or can be covered. */
  above: number
  below: number
  /** Calls it each time the page has moved, until the answered function is called. */
  hear: (listen: (news: NativeScrollEvent) => void) => () => void
}
export const PageContext = createContext<ListPage | null>(null)
export const useDragPage = () => use(PageContext)

/** A finger drags something in a list. Then neither the page nor the parts beside each other move. */
export const useIsDragging = create(() => false)
export const setDragging = (isDragging: boolean) => useIsDragging.setState(isDragging, true)

/** What a long list knows of itself, also of what is not drawn. */
export interface ShownList {
  /** Where one of its items is in the window. */
  boxOf: (key: string) => Box | null
  /** What to say about the first one in view, like its month. */
  words: () => string | null
}
const lists = new WeakMap<ListPage['place'], ShownList>()
export const listIn = (place: ListPage['place']) => lists.get(place)
export function tellList(place: ListPage['place'], list: ShownList): () => void {
  lists.set(place, list)
  return () => void lists.delete(place)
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
