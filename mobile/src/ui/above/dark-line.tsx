import { useEffect, useState, type ReactNode } from 'react'
import { Animated, type PressableProps } from 'react-native'
import { RADIUS, useColours } from '../colours'
import { hasMotion, springing } from '../motion'
import { Pressable } from '../pressable'
import { Text } from '../text'

/** One line of news above the bar, in the opposite colours of the page. It comes up from below. */
export function DarkLine({ children }: { children: ReactNode }) {
  const colours = useColours()
  const [below] = useState(() => new Animated.Value(hasMotion() ? 16 : 0))
  useEffect(() => {
    if (hasMotion()) Animated.spring(below, { ...springing('page'), toValue: 0 }).start()
  }, [below])
  return (
    <Animated.View
      testID="dark-line"
      accessibilityLiveRegion="polite"
      style={{
        transform: [{ translateY: below }],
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
    </Animated.View>
  )
}

interface DarkButtonProps extends Omit<PressableProps, 'children' | 'style'> {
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
