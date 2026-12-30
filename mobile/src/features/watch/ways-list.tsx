import { TOUCHES } from '@shared/ui/watch/watch-ways'
import { View, type ViewStyle } from 'react-native'
import { Text } from '../../ui/text'

/** The touches while watching, each with what it does. */
export const WaysList = ({ style }: { style?: ViewStyle }) => (
  <View accessibilityLabel={TOUCHES.name} collapsable={false} style={[{ gap: 8 }, style]}>
    {TOUCHES.ways.map(({ how, does }) => (
      <View key={how} accessible style={{ flexDirection: 'row', gap: 16 }}>
        <Text size="small" style={{ flex: 1 }}>
          {how}
        </Text>
        <Text size="small" tone="muted" style={{ flex: 1, textAlign: 'right' }}>
          {does}
        </Text>
      </View>
    ))}
  </View>
)
