import { requireNativeView } from 'expo'
import type { ComponentType } from 'react'
import type { ViewProps } from 'react-native'

export interface SwipeAwayProps extends ViewProps {
  isOn: boolean
  /** How long the page glides after the finger let go. */
  glideMs: number
  /** The four numbers of its curve. */
  curve: readonly number[]
  /** The part of the width after which letting go counts. */
  far: number
  /** So many dp in a second count too, however short the way was. */
  fast: number
  /** The upper page is gone from the screen. The app has to take it away. */
  onAway: () => void
}

/** Pages on top of each other. A finger pulls the upper one away, and only that one is there otherwise. */
export const SwipeAway: ComponentType<SwipeAwayProps> = requireNativeView(
  'GrabmuxEngine',
  'SwipeAway',
)
