import { Text as NativeText, type TextProps as NativeProps, type TextStyle } from 'react-native'
import { useColours, type ColourName } from './colours'

const TONES = {
  normal: 'foreground',
  muted: 'muted-foreground',
  error: 'destructive',
  success: 'success',
  onSignal: 'primary-foreground',
} as const satisfies Record<string, ColourName>

const SIZES = {
  small: { fontSize: 14, lineHeight: 20 },
  normal: { fontSize: 16, lineHeight: 23 },
  large: { fontSize: 19, lineHeight: 26 },
}

export interface TextProps extends NativeProps {
  tone?: keyof typeof TONES
  size?: keyof typeof SIZES
  isBold?: boolean
}

/** All text of the app, in the open font that is close to the one of the desktop app. */
export function Text({ tone = 'normal', size = 'normal', isBold, style, ...props }: TextProps) {
  const colours = useColours()
  return (
    <NativeText
      style={[
        SIZES[size],
        {
          color: colours[TONES[tone]],
          fontFamily: isBold ? 'Selawik-Semibold' : 'Selawik-Regular',
        },
        style,
      ]}
      {...props}
    />
  )
}

/** A heading, in the letters of road signs. */
export function Heading({ tone = 'normal', style, ...props }: Omit<TextProps, 'size' | 'isBold'>) {
  const colours = useColours()
  const base: TextStyle = { fontSize: 26, lineHeight: 31, fontFamily: 'DINish-Semibold' }
  return (
    <NativeText
      accessibilityRole="header"
      style={[base, { color: colours[TONES[tone]] }, style]}
      {...props}
    />
  )
}

/** Something that went wrong. A screen reader says it at once. */
export const Alert = (props: TextProps) => (
  <Text tone="error" accessibilityRole="alert" accessibilityLiveRegion="assertive" {...props} />
)

/** News that a screen reader says when it has time. */
export const Status = (props: TextProps) => <Text accessibilityLiveRegion="polite" {...props} />
