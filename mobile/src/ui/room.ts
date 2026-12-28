import { createContext, use } from 'react'
import { useWindowDimensions } from 'react-native'

/** The width of what is around, where that is not the whole window. */
export const OwnWidth = createContext<number | null>(null)

/** What a page or a panel has for itself, and how large the letters are. */
export function useRoom(): { width: number; height: number; fontScale: number } {
  const window = useWindowDimensions()
  const width = use(OwnWidth) ?? window.width
  return { width, height: window.height, fontScale: window.fontScale }
}

/** The widths from which Google's apps use the room in another way, and the height of a phone on its side. */
const WIDE = 600
const VERY_WIDE = 840
const LOW = 480

interface WindowShape {
  /** A phone on its side. Its height is precious. */
  isLow: boolean
  /** The parts of the app stand at the left edge. */
  hasRail: boolean
  /** Two things have room beside each other. */
  hasTwo: boolean
}
export function useWindowShape(): WindowShape {
  const { width, height } = useWindowDimensions()
  const isLow = height < LOW
  return {
    isLow: isLow && width >= WIDE,
    hasRail: !isLow && width >= WIDE,
    hasTwo: !isLow && width >= VERY_WIDE,
  }
}

/** The column with the parts of the app. */
export const RAIL_WIDTH = 96
