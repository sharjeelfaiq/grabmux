import { PixelRatio, Text as NativeText, type TextProps as NativeProps } from 'react-native'
import { useColours, type ColourName } from './colours'
import { isRightToLeft, lineRoom, useLargest, wordsIn } from './letters'

const TONES = {
  normal: 'foreground',
  muted: 'muted-foreground',
  error: 'destructive',
  success: 'success',
  onSignal: 'primary-foreground',
  onChosen: 'background',
} as const satisfies Record<string, ColourName>

/** The sizes of type from docs/design. A test compares them, and no other file has a size of its own. */
export const SIZES = {
  label: { fontSize: 12, lineHeight: 16 },
  small: { fontSize: 14, lineHeight: 20 },
  tile: { fontSize: 15, lineHeight: 20 },
  normal: { fontSize: 16, lineHeight: 22 },
  large: { fontSize: 19, lineHeight: 25 },
  heading: { fontSize: 22, lineHeight: 28 },
  page: { fontSize: 24, lineHeight: 32 },
  start: { fontSize: 32, lineHeight: 40, letterSpacing: -0.5 },
  number: { fontSize: 44, lineHeight: 54 },
}

interface TextProps extends NativeProps {
  tone?: keyof typeof TONES
  size?: keyof typeof SIZES
  isBold?: boolean
}

/** Where the words stand and how much room a line has. */
function layOf(words: string, size: keyof typeof SIZES) {
  const lay = SIZES[size]
  const lineHeight = lay.lineHeight * lineRoom(words)
  return { ...lay, lineHeight, ...(isRightToLeft(words) && ({ textAlign: 'right' } as const)) }
}

/** Large letters get a third line, so that a title still says what it is about. */
const linesOf = (lines: number | undefined): number | undefined =>
  lines === 2 && PixelRatio.getFontScale() > 1.3 ? 3 : lines

/** All text of the app, in the same typeface as the desktop app. */
export function Text({ tone = 'normal', size = 'normal', isBold, style, ...props }: TextProps) {
  const colours = useColours()
  return (
    <NativeText
      style={[
        layOf(wordsIn(props.children), size),
        {
          color: colours[TONES[tone]],
          fontFamily: isBold ? 'GoogleSans-SemiBold' : 'GoogleSans-Regular',
        },
        style,
      ]}
      {...props}
      numberOfLines={linesOf(props.numberOfLines)}
    />
  )
}

interface HeadingProps extends Omit<TextProps, 'isBold'> {
  /** So much of the width of the page belongs to other things. */
  beside?: number
}

/** It gets as large as the user wants, as long as its longest word fits on a line. */
export function Heading(props: HeadingProps) {
  const { tone = 'normal', size = 'heading', beside = 72, style, ...others } = props
  const colours = useColours()
  const words = wordsIn(props.children)
  return (
    <NativeText
      accessibilityRole="header"
      // No single word alone on the last line. Only the title of a video is cut, and it fills its lines.
      textBreakStrategy={props.numberOfLines ? 'highQuality' : 'balanced'}
      maxFontSizeMultiplier={useLargest(words, SIZES[size].fontSize, beside)}
      style={[
        layOf(words, size),
        { fontFamily: 'GoogleSans-Bold', color: colours[TONES[tone]] },
        style,
      ]}
      {...others}
    />
  )
}

/** Something that went wrong. A screen reader says it at once. */
export const Alert = (props: TextProps) => (
  <Text tone="error" accessibilityRole="alert" accessibilityLiveRegion="assertive" {...props} />
)

/** News that a screen reader says when it has time. */
export const Status = (props: TextProps) => <Text accessibilityLiveRegion="polite" {...props} />
