import { View } from 'react-native'
import { useGround } from './colours'

interface FadeProps {
  height: number
  /** How far it is above the lower edge of what it is in. */
  bottom?: number | '100%'
  /** From here down, nothing of the page is seen. */
  solidAt: '40%' | '70%'
}

/** The page ends in its own colour, so that no half line of it stands beside or above what lies there. */
export function Fade({ height, bottom = 0, solidAt }: FadeProps) {
  const ground = useGround()
  return (
    <View
      testID="fade"
      pointerEvents="none"
      style={{
        ...{ position: 'absolute', left: 0, right: 0, bottom, height },
        backgroundImage: `linear-gradient(${ground}00, ${ground} ${solidAt})`,
      }}
    />
  )
}
