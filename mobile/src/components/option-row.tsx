import type { ReactNode } from 'react'
import { View } from 'react-native'
import { Text } from '../ui/text'

/** One kind of choice with its name, below the list of qualities. */
export function OptionRow({ name, children }: { name: string; children: ReactNode }) {
  return (
    <View style={{ paddingHorizontal: 14, paddingVertical: 10, gap: 2 }}>
      <Text isBold accessibilityRole="header">
        {name}
      </Text>
      {children}
    </View>
  )
}
