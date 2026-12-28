import type { ReactNode } from 'react'
import { View, type PressableProps, type ViewStyle } from 'react-native'
import { RADIUS, useColours } from './colours'
import { Answer, Pressable } from './pressable'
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
  const radius = isLarge ? RADIUS.large : RADIUS.medium
  const isMain = variant === 'default' && !disabled
  const ground = isOn
    ? colours.foreground
    : isMain
      ? colours.primary
      : variant === 'raised'
        ? colours.background
        : colours.muted
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: disabled === true, selected: isOn }}
      disabled={disabled}
      isDrawnInside
      style={[{ minHeight: 48, justifyContent: 'center' }, style]}
      {...others}
    >
      <View
        style={{
          minHeight: isLarge ? 56 : isSmall ? 38 : 48,
          justifyContent: 'center',
          alignItems: variant === 'row' ? 'flex-start' : 'center',
          borderRadius: radius,
          paddingHorizontal: isBare ? 8 : isSmall ? 13 : 16,
          paddingVertical: isSmall ? 6 : 10,
          backgroundColor: isBare ? undefined : ground,
        }}
      >
        <Text
          isBold
          size={isSmall && variant !== 'plain' ? 'tile' : 'normal'}
          tone={disabled ? 'muted' : isOn ? 'onChosen' : isMain ? 'onSignal' : 'normal'}
          style={[
            { textAlign: 'center' },
            variant === 'link' && !disabled && { textDecorationLine: 'underline' },
          ]}
        >
          {children}
        </Text>
        <Answer
          radius={radius}
          ground={isOn ? 'dark' : isMain ? 'signal' : 'page'}
          hasGround={!isBare}
        />
      </View>
    </Pressable>
  )
}
