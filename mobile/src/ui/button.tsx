import type { ReactNode } from 'react'
import { View, type PressableProps, type ViewStyle } from 'react-native'
import { FADED, RADIUS, useColours, useRaised } from './colours'
import { Answer, Ground, Pressable } from './pressable'
import { Text } from './text'

interface ButtonProps extends Omit<PressableProps, 'children' | 'style'> {
  /**
   * "default" is the one main button, "plain" has only its words, and "link" is for what is seldom needed.
   */
  variant?: 'default' | 'quiet' | 'plain' | 'link'
  /** Lower, for a button beside a heading or in a row. A finger still has the usual room. */
  isSmall?: boolean
  /** Higher, for the main button of a panel. */
  isLarge?: boolean
  /** A few letters that share a line with others. */
  isNarrow?: boolean
  /** One of several of which some are on. */
  isOn?: boolean
  /** It was pressed, and what it does has not begun yet. It keeps the look of a pressed button. */
  isBusy?: boolean
  /** It deletes something. */
  isDeleting?: boolean
  children: ReactNode
  style?: ViewStyle
}

/** Half of its height, so that its ends are round. Two lines of words keep these corners. */
const SIZES = {
  small: { minHeight: 40, paddingHorizontal: 16, radius: 20, pressedRadius: RADIUS.medium },
  usual: { minHeight: 48, paddingHorizontal: 20, radius: 24, pressedRadius: RADIUS.medium },
  large: { minHeight: 56, paddingHorizontal: 24, radius: 28, pressedRadius: RADIUS.large },
}

export function Button(props: ButtonProps) {
  const { variant = 'quiet', isSmall, isLarge, isNarrow, isOn, isBusy, isDeleting, ...rest } = props
  const { disabled, children, style, ...others } = rest
  const colours = useColours()
  const isBare = variant === 'link' || variant === 'plain'
  const isMain = variant === 'default' && !disabled
  const raised = useRaised()
  const ground = isOn ? colours.foreground : isMain ? colours.primary : raised
  const { pressedRadius, ...room } = SIZES[isLarge ? 'large' : isSmall ? 'small' : 'usual']
  const radius = isBusy ? pressedRadius : room.radius
  const words = (
    <Text
      isBold
      size={isSmall && variant !== 'plain' ? 'tile' : 'normal'}
      tone={isOn ? 'onChosen' : isMain ? 'onSignal' : isDeleting ? 'error' : 'normal'}
      style={[
        { textAlign: 'center' },
        variant === 'link' && { textDecorationLine: 'underline' },
        disabled && { color: colours.foreground + FADED.words },
      ]}
    >
      {children}
    </Text>
  )
  const inside: ViewStyle = {
    minHeight: room.minHeight,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: isSmall ? 6 : 10,
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: disabled === true, selected: isOn, busy: isBusy }}
      // Its words change a moment after the press, and only then a screen reader says them.
      accessibilityLiveRegion={isBusy ? 'polite' : undefined}
      disabled={disabled}
      isDrawnInside
      // Its words go on in a second line before it gets wider than the page.
      style={[{ minHeight: 48, maxWidth: '100%', justifyContent: 'center' }, style]}
      {...others}
    >
      {isBare ? (
        // It begins where the text around it begins, and its answer goes beyond.
        <View style={{ ...inside, paddingHorizontal: 8 }}>
          {words}
          <Answer radius={20} pressedRadius={RADIUS.medium} inset={{ x: -4, y: isSmall ? 0 : 4 }} />
        </View>
      ) : (
        <Ground
          {...{ radius, pressedRadius }}
          ground={isOn ? 'dark' : isMain ? 'signal' : 'page'}
          style={{
            ...inside,
            paddingHorizontal: isNarrow ? 4 : room.paddingHorizontal,
            backgroundColor: disabled ? colours.foreground + FADED.ground : ground,
          }}
        >
          {words}
        </Ground>
      )}
    </Pressable>
  )
}
