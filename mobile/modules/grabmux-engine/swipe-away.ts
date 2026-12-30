import { requireNativeView } from 'expo'
import type { ComponentType } from 'react'
import type { ViewProps } from 'react-native'

export interface SwipeAwayProps extends ViewProps {
  isOn: boolean
  /** The view below the upper one is seen too. */
  isClear?: boolean
  /** It is a panel at the lower edge, which goes down together with the darkness around it. */
  isDown?: boolean
  /** The panel comes up from the edge by itself when it is there for the first time. */
  rises?: boolean
  /** With another number, it comes back to its place. */
  round?: number
  /** The spring that brings it to its end after the finger let go. Without a stiffness it is there at once. */
  damping: number
  stiffness: number
  /** The part of its own size after which letting go counts. */
  far: number
  /** So many dp in a second count too, however short the way was. */
  fast: number
  /** The upper view is gone from the screen. The app has to take it away. */
  onAway: () => void
  /** Says with onPull how much of the upper view has gone, each time it moves. */
  tellsPull?: boolean
  onPull?: (event: { nativeEvent: { gone: number } }) => void
}

/** Views on top of each other. A finger pulls the last one away: a page to the side, or a panel down. */
export const SwipeAway: ComponentType<SwipeAwayProps> = requireNativeView(
  'GrabmuxEngine',
  'SwipeAway',
)
