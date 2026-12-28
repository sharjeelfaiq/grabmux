import { requireNativeView } from 'expo'
import type { ComponentType } from 'react'
import type { ViewProps } from 'react-native'

export interface ChangingShapeProps extends ViewProps {
  /** For each shape, how far its edge is from the middle, all the way around. 1 is the edge of the view. */
  shapes: readonly (readonly number[])[]
  /** Like #121512. */
  colour: string
  /** Shows the first shape only. */
  isStill: boolean
}

/** Turns, and goes from one shape to the next. Android draws it alone, so a busy app does not stop it. */
export const ChangingShape: ComponentType<ChangingShapeProps> = requireNativeView(
  'GrabmuxEngine',
  'ChangingShape',
)
