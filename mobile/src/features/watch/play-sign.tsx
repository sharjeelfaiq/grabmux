import { useEffect, useState } from 'react'
import { Animated, View } from 'react-native'
import { ON_PICTURE, PLAY_SIGN, TAG } from '../../ui/colours'
import { Icon } from '../../ui/icon'
import { hasMotion, timing, TIMES, useSprung } from '../../ui/motion'
import { FILL } from '../../ui/picture'

/** In the middle of a video that is paused. When it goes on, the sign becomes the one for pause and leaves. */
export function PlaySign({ isPaused }: { isPaused: boolean }) {
  const [isThere, setIsThere] = useState(isPaused)
  const [opacity] = useState(() => new Animated.Value(1))
  const corners = useSprung(isPaused ? PLAY_SIGN.play : PLAY_SIGN.pause)
  if (isPaused && !isThere) setIsThere(true)
  if (!isPaused && isThere && !hasMotion()) setIsThere(false)
  useEffect(() => {
    if (isPaused) return opacity.setValue(1)
    const leaves = Animated.timing(opacity, {
      ...{ ...timing('short'), delay: TIMES.long, toValue: 0 },
    })
    leaves.start(({ finished }) => finished && setIsThere(false))
    return () => leaves.stop()
  }, [isPaused, opacity])
  if (!isThere) return null
  const { size } = PLAY_SIGN
  return (
    <View pointerEvents="none" style={[FILL, { alignItems: 'center', justifyContent: 'center' }]}>
      <Animated.View
        testID="play-sign"
        style={{
          ...{ width: size, height: size, alignItems: 'center', justifyContent: 'center' },
          ...{ borderRadius: corners, backgroundColor: TAG, opacity },
        }}
      >
        <Icon name={isPaused ? 'play' : 'pause'} size={36} colour={ON_PICTURE} />
      </Animated.View>
    </View>
  )
}
