import { useState } from 'react'
import { Animated, View } from 'react-native'
import { RADIUS, useColours, useRaised } from '../../ui/colours'
import { FILL } from '../../ui/picture'
import { useGlide } from '../../ui/progress/line'
import { Text } from '../../ui/text'

/** The Download button after the press: it fills up while the video comes in. */
export function FillingButton({ percent }: { percent: number | null }) {
  const colours = useColours()
  const raised = useRaised()
  const [width, setWidth] = useState(0)
  const { cover, content } = useGlide(percent ?? 0, width)
  const text = percent === null ? 'Saving' : `Saving, ${Math.floor(percent)}%`
  const words = (tone: 'normal' | 'onSignal') => (
    <Text isBold tone={tone} style={{ fontVariant: ['tabular-nums'] }}>
      {text}
    </Text>
  )
  const middle = { ...FILL, alignItems: 'center', justifyContent: 'center' } as const
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel="Download"
      accessibilityValue={
        percent === null ? { text } : { min: 0, max: 100, now: Math.floor(percent) }
      }
      onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}
      style={{
        ...{ flex: 1, minHeight: 56, overflow: 'hidden' },
        ...{ borderRadius: RADIUS.sheet, backgroundColor: raised },
      }}
    >
      <View style={middle}>{words('normal')}</View>
      <Animated.View style={[FILL, { overflow: 'hidden' }, cover]}>
        <Animated.View style={[middle, { backgroundColor: colours.primary }, content]}>
          {words('onSignal')}
        </Animated.View>
      </Animated.View>
    </View>
  )
}
