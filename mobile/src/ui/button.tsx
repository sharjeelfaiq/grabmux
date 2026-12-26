import type { ReactNode } from 'react'
import { Pressable, View, type PressableProps, type ViewStyle } from 'react-native'
import { RADIUS, useColours } from './colours'
import { Released } from './released'
import { Text } from './text'

interface ButtonProps extends Omit<PressableProps, 'children' | 'style'> {
  /**
   * "default" is the one main button, and "link" is for what is seldom needed. "raised" stands on a
   * grey ground.
   */
  variant?: 'default' | 'quiet' | 'raised' | 'link'
  /** Lower, for a button beside a heading or in a row. A finger still has the usual room. */
  isSmall?: boolean
  /** One of several of which some are on. */
  isOn?: boolean
  children: ReactNode
  style?: ViewStyle
}

export function Button(props: ButtonProps) {
  const { variant = 'quiet', isSmall, isOn, disabled, children, style, ...others } = props
  const colours = useColours()
  const isMain = variant === 'default' && !disabled
  const ground = (isPressed: boolean): string => {
    if (variant === 'link') return isPressed ? colours.muted : 'transparent'
    if (isOn) return colours.foreground
    if (isMain) return isPressed ? colours['primary-hover'] : colours.primary
    if (variant === 'raised') return isPressed ? colours.muted : colours.background
    return isPressed ? colours['muted-hover'] : colours.muted
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: disabled === true, selected: isOn }}
      disabled={disabled}
      style={[{ minHeight: 48, justifyContent: 'center' }, style]}
      {...others}
    >
      {({ pressed }) => (
        <View
          style={{
            minHeight: isSmall ? 38 : 48,
            justifyContent: 'center',
            alignItems: 'center',
            borderRadius: RADIUS.medium,
            paddingHorizontal: variant === 'link' ? 8 : isSmall ? 13 : 16,
            paddingVertical: isSmall ? 6 : 10,
            backgroundColor: ground(pressed),
          }}
        >
          <Released isPressed={pressed} colour={ground(true)} radius={RADIUS.medium} />
          <Text
            isBold
            tone={disabled ? 'muted' : isOn ? 'onChosen' : isMain ? 'onSignal' : 'normal'}
            style={[
              { textAlign: 'center' },
              isSmall && { fontSize: 15, lineHeight: 20 },
              variant === 'link' && !disabled && { textDecorationLine: 'underline' },
            ]}
          >
            {children}
          </Text>
        </View>
      )}
    </Pressable>
  )
}
