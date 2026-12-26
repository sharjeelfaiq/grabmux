import { useEffect, useState } from 'react'
import { Animated } from 'react-native'
import { hasMotion, timing } from './motion'

interface ReleasedProps {
  isPressed: boolean
  /** The colour that it had while it was pressed. */
  colour: string
  radius?: number
}

/**
 * What is pressed changes its colour at once. This lets the colour go softly when the finger goes. It is
 * the first thing inside, so that it lies below the words.
 */
export function Released({ isPressed, ...others }: ReleasedProps) {
  const [wasPressed, setWasPressed] = useState(isPressed)
  const [releases, setReleases] = useState(0)
  if (wasPressed !== isPressed) {
    setWasPressed(isPressed)
    if (!isPressed && hasMotion()) setReleases(releases + 1)
  }
  return releases > 0 && !isPressed && <Fading key={releases} {...others} />
}

function Fading({ colour, radius }: Omit<ReleasedProps, 'isPressed'>) {
  const [opacity] = useState(() => new Animated.Value(1))
  useEffect(() => Animated.timing(opacity, { ...timing('fade'), toValue: 0 }).start(), [opacity])
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        borderRadius: radius,
        backgroundColor: colour,
        opacity,
      }}
    />
  )
}
