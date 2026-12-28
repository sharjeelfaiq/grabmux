import { useEffect, useState } from 'react'
import { Animated, Pressable, View } from 'react-native'
import { useColours } from './colours'
import { hasMotion, timing } from './motion'

const TRACK = { width: 52, height: 32, borderRadius: 16 } as const
const KNOB = {
  position: 'absolute',
  top: 4,
  left: 4,
  width: 24,
  height: 24,
  borderRadius: 12,
} as const
/** So far the knob goes, in dp. */
const WAY = 20

interface SwitchProps {
  label: string
  isOn: boolean
  onChange: (isOn: boolean) => void
}

/** Something that is on or off. It works at once. */
export function Switch({ label, isOn, onChange }: SwitchProps) {
  const colours = useColours()
  // From 0 to 1. What it looks like when it is on lies above what it looks like when it is off.
  const [on] = useState(() => new Animated.Value(Number(isOn)))
  useEffect(() => {
    const toValue = Number(isOn)
    if (hasMotion()) Animated.timing(on, { ...timing('short', 'moves'), toValue }).start()
    else on.setValue(toValue)
  }, [on, isOn])
  const slides = {
    transform: [
      { translateX: on.interpolate({ inputRange: [0, 1], outputRange: [0, WAY] }) },
      { scale: on.interpolate({ inputRange: [0, 1], outputRange: [2 / 3, 1] }) },
    ],
  }
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: isOn }}
      onPress={() => onChange(!isOn)}
      style={{ minHeight: 48, minWidth: 48, justifyContent: 'center', alignItems: 'flex-end' }}
    >
      <View style={[TRACK, { backgroundColor: colours.input }]}>
        <Animated.View style={[TRACK, { opacity: on, backgroundColor: colours.mark }]} />
        <Animated.View style={[KNOB, { backgroundColor: '#ffffff' }, slides]} />
        <Animated.View
          style={[KNOB, { opacity: on, backgroundColor: colours['mark-foreground'] }, slides]}
        />
      </View>
    </Pressable>
  )
}
