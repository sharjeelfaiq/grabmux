import { Pressable, View } from 'react-native'
import { RADIUS, useColours } from './colours'
import { Icon } from './icon'
import { Text } from './text'

interface LineButtonProps {
  name: string
  /** What is chosen now, or how many there are. */
  value?: string
  label?: string
  onPress: () => void
}

/** A line that opens something: its name on the left, and what is chosen on the right. */
export function LineButton({ name, value, label, onPress }: LineButtonProps) {
  const colours = useColours()
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label ?? (value ? `${name}: ${value}` : name)}
      onPress={onPress}
      style={{ minHeight: 56 }}
    >
      {({ pressed }) => (
        <View
          style={{
            flexGrow: 1,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 12,
            marginHorizontal: -8,
            paddingHorizontal: 8,
            paddingVertical: 8,
            borderRadius: RADIUS.medium,
            backgroundColor: pressed ? colours.muted : undefined,
          }}
        >
          <Text isBold style={{ flexShrink: 1 }}>
            {name}
          </Text>
          <Text tone="muted" style={{ flex: 1, textAlign: 'right' }}>
            {value}
          </Text>
          <Icon name="next" size={18} colour="muted-foreground" />
        </View>
      )}
    </Pressable>
  )
}
