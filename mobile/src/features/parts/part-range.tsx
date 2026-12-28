import { timeText } from '@shared/common/time-text'
import type { partChoices } from '@shared/ui/parts/part-choices'
import { useState } from 'react'
import { View } from 'react-native'
import { useColours } from '../../ui/colours'
import { Handle, SLIDER, useDragged, Value } from '../../ui/slider'

/** So far from the middle of a handle the line goes on. */
const AWAY = SLIDER.handle.width / 2 + SLIDER.gap
/** At a handle the line has nearly straight ends, and round ones where the video begins and ends. */
const [ROUND, STRAIGHT] = [SLIDER.line / 2, 2]

/** The whole video as a line with the chosen part in it. Its two ends can be dragged. */
export function PartRange(range: NonNullable<ReturnType<typeof partChoices>['range']>) {
  const { from, to, seconds, startUntil, endFrom, moveStart, moveEnd } = range
  const colours = useColours()
  const [width, setWidth] = useState(0)
  const perPoint = width > 0 ? seconds / width : 0
  const [left, right] = [(from / seconds) * width, (to / seconds) * width]
  // Close together, each end keeps its own half of the room between them.
  const half = Math.min(SLIDER.height / 2, (right - left) / 2)
  return (
    // The two fields below do the same for a screen reader.
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}
      style={{
        ...{ height: SLIDER.height, justifyContent: 'center', opacity: width > 0 ? 1 : 0 },
        // Room for the time above a handle, so that it does not cover the title.
        marginTop: 12,
      }}
    >
      <Line from={0} to={left - AWAY} colour={colours.track} ends={[ROUND, STRAIGHT]} />
      <Line from={left + AWAY} to={right - AWAY} colour={colours.primary} />
      <Line from={right + AWAY} to={width} colour={colours.track} ends={[STRAIGHT, ROUND]} />
      <End
        {...{ width, perPoint, place: left, time: from, least: 0, most: startUntil }}
        target={left + half - SLIDER.height}
        move={moveStart}
      />
      <End
        {...{ width, perPoint, place: right, time: to, least: endFrom, most: seconds }}
        target={right - half}
        move={moveEnd}
      />
    </View>
  )
}

interface LineProps {
  from: number
  to: number
  colour: string
  ends?: readonly [left: number, right: number]
}
const Line = ({ from, to, colour, ends: [left, right] = [STRAIGHT, STRAIGHT] }: LineProps) =>
  to > from && (
    <View
      style={{
        ...{ position: 'absolute', left: from, width: to - from, height: SLIDER.line },
        ...{ borderTopLeftRadius: left, borderBottomLeftRadius: left },
        ...{ borderTopRightRadius: right, borderBottomRightRadius: right },
        backgroundColor: colour,
      }}
    />
  )

interface EndProps {
  /** Of the whole line. */
  width: number
  perPoint: number
  /** Where the handle stands, and where the room for a finger begins. */
  place: number
  target: number
  time: number
  least: number
  most: number
  move: (time: number) => void
}

function End({ width, perPoint, place, target, time, least, most, move }: EndProps) {
  const { isHeld, touches } = useDragged({ now: time, least, most, perPoint, change: move })
  return (
    <>
      <View
        {...touches}
        testID="end"
        style={{
          ...{ position: 'absolute', left: target, width: SLIDER.height, height: SLIDER.height },
          justifyContent: 'center',
        }}
      >
        <View style={{ position: 'absolute', left: place - target - SLIDER.handle.width / 2 }}>
          <Handle isHeld={isHeld} />
        </View>
      </View>
      {isHeld && (
        <Value place={place} width={width}>
          {timeText(time)}
        </Value>
      )}
    </>
  )
}
