import { Pressable, View } from 'react-native'
import { useColours } from './colours'

interface SwitchProps {
  label: string
  isOn: boolean
  onChange: (isOn: boolean) => void
}

/** Something that is on or off. It works at once. */
export function Switch({ label, isOn, onChange }: SwitchProps) {
  const colours = useColours()
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: isOn }}
      onPress={() => onChange(!isOn)}
      style={{ minHeight: 48, minWidth: 48, justifyContent: 'center', alignItems: 'flex-end' }}
    >
      <View
        style={{
          width: 46,
          height: 28,
          padding: 4,
          borderRadius: 14,
          alignItems: isOn ? 'flex-end' : 'flex-start',
          backgroundColor: isOn ? colours.mark : colours.input,
        }}
      >
        <View
          style={{
            width: 20,
            height: 20,
            borderRadius: 10,
            backgroundColor: isOn ? colours['mark-foreground'] : '#ffffff',
          }}
        />
      </View>
    </Pressable>
  )
}
