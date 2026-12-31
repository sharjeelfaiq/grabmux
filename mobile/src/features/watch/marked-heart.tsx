import { useEffect, useState } from 'react'
import { Animated } from 'react-native'
import { TAG } from '../../ui/colours'
import { Icon } from '../../ui/icon'
import { hasMotion, timing } from '../../ui/motion'
import type { Marked } from './taps'

const SIZE = 88
/** So long it is there before it goes, in milliseconds. */
const STAY_MS = 500

/** Appears where a finger has marked a favourite, and goes by itself. Its ground lets it be read on every picture. */
export function MarkedHeart({ x, y }: Marked) {
  const [isThere, setIsThere] = useState(true)
  const [opacity] = useState(() => new Animated.Value(hasMotion() ? 0 : 1))
  useEffect(() => {
    if (!hasMotion()) {
      const timer = setTimeout(() => setIsThere(false), STAY_MS)
      return () => clearTimeout(timer)
    }
    const shows = Animated.sequence([
      Animated.timing(opacity, { ...timing('fade'), toValue: 1 }),
      Animated.timing(opacity, { ...timing('short'), delay: STAY_MS, toValue: 0 }),
    ])
    shows.start(({ finished }) => finished && setIsThere(false))
    return () => shows.stop()
  }, [opacity])
  if (!isThere) return null
  return (
    <Animated.View
      testID="marked-heart"
      pointerEvents="none"
      style={{
        ...{ position: 'absolute', left: x - SIZE / 2, top: y - SIZE / 2, opacity },
        ...{ width: SIZE, height: SIZE, borderRadius: SIZE / 2, backgroundColor: TAG },
        ...{ alignItems: 'center', justifyContent: 'center' },
      }}
    >
      <Icon name="heartFull" size={44} colour="primary" />
    </Animated.View>
  )
}
