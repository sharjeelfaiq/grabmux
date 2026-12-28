import { useEffect, useState } from 'react'
import { Animated, Easing, View } from 'react-native'
import Svg, { Path } from 'react-native-svg'
import { FILL } from '../picture'

/** So far it goes to both sides, and from one top to the next. */
export const WAVE = { height: 3, length: 40 } as const
const QUARTER = WAVE.length / 4

/** From a place on the middle to the next top or bottom, or back to the middle: nearly a sine. */
const quarters = [
  (up: number) => `c3.26 ${1.54 * up} 6.38 ${WAVE.height * up} ${QUARTER} ${WAVE.height * up}`,
  (up: number) => `c3.62 0 6.74 ${-1.46 * up} ${QUARTER} ${-WAVE.height * up}`,
]
const ONE_WAVE = [1, -1].flatMap((up) => quarters.map((quarter) => quarter(up))).join('')

/** Where the end of the wave is while the wave goes on by one length. */
const STEPS = Array.from({ length: 17 }, (_, step) => step / 16)
const END = STEPS.map((part) => -WAVE.height * Math.sin(part * 2 * Math.PI))

interface WaveProps {
  /** Of the yellow part, in dp. */
  thickness: number
  width: number
  colour: string
  isMoving: boolean
}

/**
 * A line with soft waves that go towards its end, one length in a second. It is drawn once, longer than it is seen, and
 * Android only moves it. That costs less than drawing it again for every picture of the screen.
 */
export function Wave({ thickness, width, colour, isMoving }: WaveProps) {
  const [way] = useState(() => new Animated.Value(0))
  useEffect(() => {
    if (!isMoving) return
    const run = { toValue: 1, duration: 1000, easing: Easing.linear, useNativeDriver: true }
    const runs = Animated.loop(Animated.timing(way, run))
    runs.start()
    return () => runs.stop()
  }, [way, isMoving])
  const height = thickness + 2 * WAVE.height
  const waves = Math.ceil(width / WAVE.length) + 1
  const length = waves * WAVE.length
  const translateX = way.interpolate({ inputRange: [0, 1], outputRange: [0, WAVE.length] })
  const translateY = way.interpolate({ inputRange: STEPS, outputRange: END })
  return (
    <View testID="wave" style={FILL}>
      <View style={[FILL, { right: thickness / 2, overflow: 'hidden' }]}>
        <Animated.View
          style={{ position: 'absolute', right: 0, width: length, transform: [{ translateX }] }}
        >
          <Svg width={length} height={height}>
            <Path
              d={`M0 ${height / 2}${ONE_WAVE.repeat(waves)}`}
              fill="none"
              stroke={colour}
              strokeWidth={thickness}
            />
          </Svg>
        </Animated.View>
      </View>
      {/* Its round end goes up and down with it. */}
      <Animated.View
        style={{
          ...{ position: 'absolute', right: 0, top: WAVE.height, width: thickness },
          ...{ height: thickness, borderRadius: thickness / 2, backgroundColor: colour },
          transform: [{ translateY }],
        }}
      />
    </View>
  )
}
