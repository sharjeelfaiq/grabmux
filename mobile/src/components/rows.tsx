import type { ReactNode } from 'react'
import { View } from 'react-native'
import { Text } from '../ui/text'

interface RowProps {
  name: string
  /** What it means, in small letters. */
  note?: ReactNode
  /** Something small that stands on the right, such as a switch. */
  control?: ReactNode
  /** Below the name. */
  children?: ReactNode
}

/** One setting or fact. */
export const Row = ({ name, note, control, children }: RowProps) => (
  <View style={{ paddingVertical: 10, gap: 8 }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
      <View style={{ flex: 1 }}>
        <Text isBold accessibilityRole="header">
          {name}
        </Text>
        {note && (
          <Text size="small" tone="muted">
            {note}
          </Text>
        )}
      </View>
      {control}
    </View>
    {children}
  </View>
)
