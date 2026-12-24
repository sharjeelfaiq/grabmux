import type { ReactNode } from 'react'
import { View } from 'react-native'
import { useColours } from '../ui/colours'
import { Wrap } from '../ui/layout'

/** One piece of news with its buttons, between the link field and the rest of the page. */
export function Notice({ children, action }: { children: ReactNode; action?: ReactNode }) {
  const colours = useColours()
  return (
    <View
      style={{
        marginTop: 16,
        gap: 12,
        padding: 14,
        borderWidth: 1,
        borderRadius: 4,
        borderColor: colours.border,
        backgroundColor: colours.muted,
      }}
    >
      {children}
      {action && <Wrap>{action}</Wrap>}
    </View>
  )
}
