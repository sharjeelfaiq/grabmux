import { useWindowDimensions } from 'react-native'
import { create } from 'zustand'
import { DarkLine } from '../../ui/above/dark-line'
import { Heading } from '../../ui/text'

const useHeld = create<{ name: string | null }>(() => ({ name: null }))
const show = (name: string | null) => useHeld.setState({ name })

/**
 * The words in the bar have no room to grow as far as the user wants. So a finger that stays on one of them sees it
 * in the full size above the bar, until it is lifted, as in Android's own bars.
 */
export function useHolding(name: string) {
  const { fontScale } = useWindowDimensions()
  if (fontScale <= 1.25) return {}
  return { onLongPress: () => show(name), onPressOut: () => show(null) }
}

export function HeldName() {
  const name = useHeld((state) => state.name)
  if (!name) return null
  return (
    <DarkLine>
      <Heading tone="onChosen" style={{ flex: 1, textAlign: 'center' }}>
        {name}
      </Heading>
    </DarkLine>
  )
}
