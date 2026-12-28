import { RADIUS } from './colours'
import { Icon } from './icon'
import { Pressable } from './pressable'
import { Text } from './text'

interface LineButtonProps {
  name: string
  /** What is chosen now, or how many there are. */
  value?: string
  label?: string
  onPress: () => void
}

/** A line that opens something: its name on the left, and what is chosen on the right. */
export const LineButton = ({ name, value, label, onPress }: LineButtonProps) => (
  <Pressable
    accessibilityRole="button"
    accessibilityLabel={label ?? (value ? `${name}: ${value}` : name)}
    onPress={onPress}
    radius={RADIUS.medium}
    style={{
      ...{ minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 12 },
      ...{ marginHorizontal: -8, paddingHorizontal: 8, paddingVertical: 8 },
    }}
  >
    <Text isBold style={{ flexShrink: 1 }}>
      {name}
    </Text>
    <Text tone="muted" style={{ flex: 1, textAlign: 'right' }}>
      {value}
    </Text>
    <Icon name="next" size={18} colour="muted-foreground" />
  </Pressable>
)
