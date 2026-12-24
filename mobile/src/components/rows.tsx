import type { ReactNode } from 'react'
import { View } from 'react-native'
import { Wrap } from '../ui/layout'
import { Text } from '../ui/text'

/** A name with its value below it, used by Settings and About. */
export function Row({ name, children }: { name: string; children: ReactNode }) {
  return (
    <View style={{ paddingVertical: 16, gap: 6 }}>
      <Text isBold accessibilityRole="header">
        {name}
      </Text>
      {children}
    </View>
  )
}

/** Text with its buttons below it. */
export function WithAction({ children, action }: { children: ReactNode; action: ReactNode }) {
  return (
    <View style={{ gap: 10 }}>
      <View style={{ gap: 4 }}>{children}</View>
      <Wrap>{action}</Wrap>
    </View>
  )
}
