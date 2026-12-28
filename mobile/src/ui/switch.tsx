import { useEffect, useState } from 'react'
import { Animated, View } from 'react-native'
import { useColours } from './colours'
import { hasMotion, springing } from './motion'
import { Pressable } from './pressable'

const TRACK = { width: 46, height: 28, borderRadius: 14 } as const
const KNOB = {
  position: 'absolute',
  top: 4,
  left: 4,
  width: 20,
  height: 20,
  borderRadius: 10,
} as const
/** So far the knob goes, in dp. */
const WAY = 18

/** Only its drawing, for a row that is the switch itself. */
export function SwitchMark({ isOn }: { isOn: boolean }) {
  const colours = useColours()
  // From 0 to 1. What it looks like when it is on lies above what it looks like when it is off.
  const [on] = useState(() => new Animated.Value(Number(isOn)))
  useEffect(() => {
    const toValue = Number(isOn)
    if (hasMotion()) Animated.spring(on, { ...springing('press'), toValue }).start()
    else on.setValue(toValue)
  }, [on, isOn])
  const slides = {
    transform: [{ translateX: on.interpolate({ inputRange: [0, 1], outputRange: [0, WAY] }) }],
  }
  return (
    <View style={[TRACK, { backgroundColor: colours.input }]}>
      <Animated.View style={[TRACK, { opacity: on, backgroundColor: colours.mark }]} />
      <Animated.View style={[KNOB, { backgroundColor: '#ffffff' }, slides]} />
      <Animated.View
        style={[KNOB, { opacity: on, backgroundColor: colours['mark-foreground'] }, slides]}
      />
    </View>
  )
}

interface SwitchProps {
  label: string
  isOn: boolean
  onChange: (isOn: boolean) => void
}

/** Something that is on or off. It works at once. */
export const Switch = ({ label, isOn, onChange }: SwitchProps) => (
  <Pressable
    accessibilityRole="switch"
    accessibilityLabel={label}
    accessibilityState={{ checked: isOn }}
    onPress={() => onChange(!isOn)}
    radius={20}
    inset={{ x: -5, y: 4 }}
    style={{ minHeight: 48, minWidth: 48, justifyContent: 'center', alignItems: 'flex-end' }}
  >
    <SwitchMark isOn={isOn} />
  </Pressable>
)
