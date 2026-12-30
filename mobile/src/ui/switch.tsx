import { Animated, View } from 'react-native'
import { useColours } from './colours'
import { useSprung } from './motion'
import { Pressable, useIsPressed } from './pressable'

const TRACK = { width: 52, height: 32, borderRadius: 16 } as const
/** The size of the knob is a second sign beside the colour, for people who see colours poorly. */
const KNOB = { off: 16, on: 24, pressed: 28 } as const
const ROUND = {
  position: 'absolute',
  top: (TRACK.height - KNOB.pressed) / 2,
  left: (TRACK.height - KNOB.pressed) / 2,
  width: KNOB.pressed,
  height: KNOB.pressed,
  borderRadius: KNOB.pressed / 2,
} as const

/** Only its drawing, for a row that is the switch itself. */
export function SwitchMark({ isOn }: { isOn: boolean }) {
  const colours = useColours()
  // From 0 to 1. What it looks like when it is on lies above what it looks like when it is off.
  const on = useSprung(Number(isOn))
  const size = useSprung(useIsPressed() ? KNOB.pressed : isOn ? KNOB.on : KNOB.off)
  const place = {
    transform: [
      { translateX: Animated.multiply(on, TRACK.width - TRACK.height) },
      { scale: Animated.divide(size, KNOB.pressed) },
    ],
  }
  return (
    <View style={TRACK}>
      <View
        style={{ ...TRACK, position: 'absolute', borderWidth: 2, borderColor: colours.input }}
      />
      <Animated.View style={[TRACK, { opacity: on, backgroundColor: colours.mark }]} />
      <Animated.View testID="knob" style={[ROUND, { backgroundColor: colours.input }, place]} />
      <Animated.View
        style={[ROUND, { opacity: on, backgroundColor: colours['mark-foreground'] }, place]}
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
    inset={{ x: -4, y: 4 }}
    style={{ minHeight: 48, minWidth: 48, justifyContent: 'center', alignItems: 'flex-end' }}
  >
    <SwitchMark isOn={isOn} />
  </Pressable>
)
