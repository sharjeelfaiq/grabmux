import type { ReactNode } from 'react'
import { Pressable, type PressableProps, type ViewStyle } from 'react-native'
import { useColours } from './colours'
import { Text } from './text'

interface ButtonProps extends Omit<PressableProps, 'children' | 'style'> {
  /** "link" is for what is seldom needed, so that it does not compete with the other buttons. */
  variant?: 'default' | 'outline' | 'link'
  children: ReactNode
  style?: ViewStyle
}

export function Button({ variant = 'outline', disabled, children, style, ...props }: ButtonProps) {
  const colours = useColours()
  const isMain = variant === 'default' && !disabled
  const shape = (isPressed: boolean): ViewStyle => ({
    minHeight: 48,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 4,
    paddingHorizontal: variant === 'link' ? 8 : 16,
    paddingVertical: 10,
    borderColor:
      variant === 'link'
        ? 'transparent'
        : disabled
          ? colours.border
          : isMain
            ? colours.primary
            : colours.input,
    backgroundColor: isMain
      ? isPressed
        ? colours['primary-hover']
        : colours.primary
      : variant === 'link' || disabled
        ? 'transparent'
        : isPressed
          ? colours.muted
          : colours.card,
    opacity: isPressed && variant === 'link' ? 0.6 : 1,
  })
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: disabled === true }}
      disabled={disabled}
      style={({ pressed }) => [shape(pressed), style]}
      {...props}
    >
      <Text
        isBold={variant === 'default'}
        tone={disabled ? 'muted' : isMain ? 'onSignal' : 'normal'}
        style={[
          { textAlign: 'center' },
          variant === 'link' && !disabled && { textDecorationLine: 'underline' },
        ]}
      >
        {children}
      </Text>
    </Pressable>
  )
}
