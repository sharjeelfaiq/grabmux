import { Pressable, View } from 'react-native'
import { RADIUS, useRowColour } from './colours'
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
  const row = useRowColour()
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label ?? (value ? `${name}: ${value}` : name)}
      onPress={onPress}
      style={{ minHeight: value ? 64 : 56 }}
    >
      {({ pressed }) => (
        <View
          style={{
            flexGrow: 1,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 12,
            paddingHorizontal: 16,
            paddingVertical: 10,
            borderRadius: pressed ? RADIUS.large : RADIUS.inner,
            backgroundColor: pressed ? row.pressed : row.rest,
          }}
        >
          <View style={{ flex: 1 }}>
            <Text isBold>{name}</Text>
            {value !== undefined && value !== '' && (
              <Text size="small" tone="muted">
                {value}
              </Text>
            )}
          </View>
          <Icon name="next" size={18} colour="muted-foreground" />
        </View>
      )}
    </Pressable>
  )
}
