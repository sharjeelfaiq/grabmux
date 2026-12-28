import type { partChoices } from '@shared/ui/parts/part-choices'
import { useState } from 'react'
import { View } from 'react-native'
import { RADIUS, useColours, useRaised } from '../../ui/colours'

const HEIGHT = 48
/** Wide enough for a finger. Only the middle of it is drawn. */
const HANDLE = 44

/** The whole video as a bar with the chosen part in it. Its two ends can be dragged. */
export function PartRange(range: NonNullable<ReturnType<typeof partChoices>['range']>) {
  const { from, to, seconds, moveStart, moveEnd } = range
  const colours = useColours()
  const raised = useRaised()
  const [width, setWidth] = useState(0)
  const place = (time: number) => (time / seconds) * width
  return (
    // The two fields below do the same for a screen reader.
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}
      style={{ height: HEIGHT, borderRadius: RADIUS.medium, backgroundColor: raised }}
    >
      <View
        style={{
          position: 'absolute',
          top: 0,
          bottom: 0,
          left: place(from),
          width: place(to - from),
          borderRadius: RADIUS.small,
          backgroundColor: colours.primary,
        }}
      />
      <Handle time={from} left={place(from)} secondsPerPoint={seconds / width} move={moveStart} />
      <Handle time={to} left={place(to)} secondsPerPoint={seconds / width} move={moveEnd} />
    </View>
  )
}

interface HandleProps {
  time: number
  left: number
  secondsPerPoint: number
  move: (time: number) => void
}

function Handle({ time, left, secondsPerPoint, move }: HandleProps) {
  const colours = useColours()
  /** Where the finger was put down. */
  const [grip, setGrip] = useState({ x: 0, time: 0 })
  return (
    <View
      onStartShouldSetResponder={() => true}
      // Otherwise the panel would take over and scroll.
      onResponderTerminationRequest={() => false}
      onResponderGrant={({ nativeEvent }) => setGrip({ x: nativeEvent.pageX, time })}
      onResponderMove={({ nativeEvent }) =>
        move(grip.time + (nativeEvent.pageX - grip.x) * secondsPerPoint)
      }
      style={{
        position: 'absolute',
        top: 0,
        left: left - HANDLE / 2,
        width: HANDLE,
        height: HEIGHT,
        alignItems: 'center',
      }}
    >
      <View
        style={{
          width: 10,
          height: HEIGHT,
          borderRadius: RADIUS.small,
          backgroundColor: colours.foreground,
        }}
      />
    </View>
  )
}
