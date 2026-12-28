import { requireNativeView } from 'expo'
import type { ComponentType } from 'react'
import type { ViewProps } from 'react-native'

/** Around a view that is swiped sideways, so that a slanted scroll does not move it. */
export const SteadySwipe: ComponentType<ViewProps> = requireNativeView('GrabmuxEngine')
