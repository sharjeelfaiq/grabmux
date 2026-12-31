import { View } from 'react-native'
import { useGround } from './colours'

/** Above what stands at its end, the page ends in its own colour, so that no half line of it is seen there. */
export function Fade() {
  const ground = useGround()
  return (
    <View
      testID="fade"
      pointerEvents="none"
      style={{
        ...{ position: 'absolute', left: 0, right: 0, bottom: '100%', height: 24 },
        backgroundImage: `linear-gradient(${ground}00, ${ground} 70%)`,
      }}
    />
  )
}
