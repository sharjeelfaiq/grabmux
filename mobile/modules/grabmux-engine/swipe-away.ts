import { requireNativeView } from 'expo'
import type { ComponentType } from 'react'
import type { ViewProps } from 'react-native'

export interface SwipeAwayProps extends ViewProps {
  isOn: boolean
  /** The view below the upper one is seen too. */
  isClear?: boolean
  /** It is a panel at the lower edge, which goes down together with the darkness around it. */
  isDown?: boolean
  /** With another number, it comes back to its place. */
  round?: number
  /** How long it glides after the finger let go. */
  glideMs: number
  /** The four numbers of its curve. */
  curve: readonly number[]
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
