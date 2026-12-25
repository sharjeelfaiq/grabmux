import { Text as NativeText, type TextProps as NativeProps } from 'react-native'
import { useColours, type ColourName } from './colours'

const TONES = {
  normal: 'foreground',
  muted: 'muted-foreground',
  error: 'destructive',
  success: 'success',
  onSignal: 'primary-foreground',
  onChosen: 'background',
} as const satisfies Record<string, ColourName>

const SIZES = {
  small: { fontSize: 14, lineHeight: 19 },
  normal: { fontSize: 16, lineHeight: 22 },
  large: { fontSize: 19, lineHeight: 25 },
}

interface TextProps extends NativeProps {
  tone?: keyof typeof TONES
  size?: keyof typeof SIZES
  isBold?: boolean
}

/** All text of the app, in the same typeface as the desktop app. */
export function Text({ tone = 'normal', size = 'normal', isBold, style, ...props }: TextProps) {
  const colours = useColours()
  return (
    <NativeText
      style={[
        SIZES[size],
        {
          color: colours[TONES[tone]],
          fontFamily: isBold ? 'Figtree-SemiBold' : 'Figtree-Regular',
        },
        style,
      ]}
      {...props}
    />
  )
}

export function Heading({ tone = 'normal', style, ...props }: Omit<TextProps, 'size' | 'isBold'>) {
  const colours = useColours()
  return (
    <NativeText
      accessibilityRole="header"
      style={[
        { fontSize: 22, lineHeight: 28, fontFamily: 'Figtree-Bold', color: colours[TONES[tone]] },
        style,
      ]}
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
