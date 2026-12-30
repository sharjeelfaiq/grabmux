import type { ReactNode } from 'react'
import { View, type ViewStyle } from 'react-native'
import { useIsTight } from '../letters'
import { ROW_PICTURE } from '../picture'

/** What else such a line can have, in points: the tick at its beginning, how long the video is, and the three dots. */
export const TICK = 36
export const LENGTH = 62
export const MENU = 42

/** The edges of the page and the gap beside the picture. */
const EDGES = 40 + 14

interface PictureRowProps {
  picture: ReactNode
  /** At the right, like the three dots or how long a video is. */
  end?: ReactNode
  /** What the line has besides the picture and the words, in points. */
  beside: number
  /** Around the words. */
  style?: ViewStyle
  children: ReactNode
}

/** A picture with words beside it. Where these would be narrow, they stand below it. */
export function PictureRow({ picture, end, beside, style, children }: PictureRowProps) {
  const isTight = useIsTight(ROW_PICTURE.width + EDGES + beside)
  if (isTight) {
    return (
      <View style={{ flex: 1, gap: 6 }}>
        <View
          style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}
        >
          {picture}
          {end}
        </View>
        <View>{children}</View>
      </View>
    )
  }
  return (
    <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 14 }}>
      {picture}
      <View style={[{ flex: 1 }, style]}>{children}</View>
      {end}
    </View>
  )
}
