import type { ReactNode, Ref } from 'react'
import { View, type HostInstance, type PressableProps } from 'react-native'
import { RADIUS, useColours } from '../colours'
import { Pressable } from '../pressable'
import { Text } from '../text'

/** One line of news above the bar, in the opposite colours of the page. */
export function DarkLine({ children }: { children: ReactNode }) {
  const colours = useColours()
  return (
    <View
      accessibilityLiveRegion="polite"
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        minHeight: 56,
        paddingLeft: 16,
        paddingRight: 8,
        paddingVertical: 4,
        borderRadius: RADIUS.large,
        backgroundColor: colours.foreground,
      }}
    >
      {children}
    </View>
  )
}

interface DarkButtonProps extends Omit<PressableProps, 'children' | 'style'> {
  ref?: Ref<HostInstance>
  children: string
}

/** The one thing to press on such a line. */
export const DarkButton = ({ children, disabled, ...props }: DarkButtonProps) => (
  <Pressable
    accessibilityRole="button"
    accessibilityState={{ disabled: disabled === true }}
    disabled={disabled}
    style={{ minHeight: 48, justifyContent: 'center', paddingHorizontal: 12 }}
    ground="dark"
    radius={RADIUS.medium}
    inset={{ y: 4 }}
    {...props}
  >
    <Text isBold tone="onChosen" style={{ opacity: disabled ? 0.7 : 1 }}>
      {children}
    </Text>
  </Pressable>
)
