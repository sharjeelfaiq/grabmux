import { createRef, use, useLayoutEffect, useState, type ComponentRef, type RefObject } from 'react'
import type { View } from 'react-native'
import { create } from 'zustand'
import { PageName } from '../../ui/moving-page'

/** A view that is on the screen. */
export type ShownView = ComponentRef<typeof View>

/** Where the picture of a saved video is in a list. It grows from there into the page Watch, and goes back to it. */
export interface PicturePlace {
  view: RefObject<ShownView | null>
  /** Null until it is loaded, and without one. */
  address: string | null
  hear: (address: string | null) => void
}

/** The same video can be on two pages, one above the other. */
const places = new Map<string, PicturePlace>()
const nameOf = (page: string, id: number) => `${page} ${id}`
export const placeOn = (page: string, id: number): PicturePlace | undefined =>
  places.get(nameOf(page, id))

export function usePicturePlace(id: number): PicturePlace {
  const [place] = useState(() => {
    const place: PicturePlace = {
      view: createRef<ShownView>(),
      address: null,
      hear: (address) => void (place.address = address),
    }
    return place
  })
  const page = use(PageName)
  useLayoutEffect(() => {
    const name = nameOf(page, id)
    places.set(name, place)
    return () => {
      if (places.get(name) === place) places.delete(name)
    }
  }, [page, id, place])
  return place
}

/** The saved video whose picture is on its way, so that nobody sees it twice. */
const useAway = create<{ away: number | null }>(() => ({ away: null }))
export const setAway = (away: number | null): void => useAway.setState({ away })
export const useIsAway = (id: number): boolean => useAway(({ away }) => away === id)

export interface Box {
  x: number
  y: number
  width: number
  height: number
}

/** Where it is in the window. React Native answers at once, also for a page that lies below another one. */
export function boxOf(view: ShownView | null | undefined): Box | null {
  let box: Box | null = null
  view?.measureInWindow((x, y, width, height) => (box = { x, y, width, height }))
  return box
}
