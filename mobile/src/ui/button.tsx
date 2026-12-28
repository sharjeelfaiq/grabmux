import type { ReactNode } from 'react'
import { Pressable, View, type PressableProps, type ViewStyle } from 'react-native'
import { RADIUS, useColours } from './colours'
import { Released } from './released'
import { Text } from './text'

interface ButtonProps extends Omit<PressableProps, 'children' | 'style'> {
  /**
   * "default" is the one main button, "plain" has only its words, "row" is an entry of a menu, and
   * "link" is for what is seldom needed. "raised" stands on a grey ground.
   */
  variant?: 'default' | 'quiet' | 'raised' | 'plain' | 'row' | 'link'
  /** Lower, for a button beside a heading or in a row. A finger still has the usual room. */
  isSmall?: boolean
  /** Higher, for the main button of a panel. */
  isLarge?: boolean
  /** One of several of which some are on. */
  isOn?: boolean
  children: ReactNode
  style?: ViewStyle
}

export function Button(props: ButtonProps) {
  const { variant = 'quiet', isSmall, isLarge, isOn, ...rest } = props
  const { disabled, children, style, ...others } = rest
  const colours = useColours()
  const isBare = variant === 'link' || variant === 'plain' || variant === 'row'
  const radius = RADIUS.full
  const pressedRadius = isLarge ? RADIUS.large : RADIUS.medium
  const isMain = variant === 'default' && !disabled
  const ground = (isPressed: boolean): string => {
    if (isBare) return isPressed ? colours.muted : 'transparent'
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
            minHeight: isLarge ? 56 : isSmall ? 38 : 48,
            justifyContent: 'center',
            alignItems: variant === 'row' ? 'flex-start' : 'center',
            borderRadius: variant === 'row' ? RADIUS.inner : pressed ? pressedRadius : radius,
            paddingHorizontal: variant === 'row' ? 16 : isBare ? 12 : isSmall ? 16 : 24,
            paddingVertical: isSmall ? 6 : 10,
            backgroundColor: ground(pressed),
          }}
        >
          <Released isPressed={pressed} colour={ground(true)} radius={radius} />
          <Text
            isBold
            tone={disabled ? 'muted' : isOn ? 'onChosen' : isMain ? 'onSignal' : 'normal'}
            style={[
              { textAlign: 'center' },
              isSmall && variant !== 'plain' && { fontSize: 15, lineHeight: 20 },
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
