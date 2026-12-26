import { ICONS, type IconName } from '@shared/ui/icons'
import { Pressable, type PressableProps, type ViewStyle } from 'react-native'
import Svg, { Path } from 'react-native-svg'
import { useColours, type ColourName } from './colours'

interface IconProps {
  name: IconName
  size?: number
  colour?: ColourName
  /** Of its lines. */
  weight?: number
}

/** Only a drawing. What it means is said by the words beside it, or by the button around it. */
export function Icon({ name, size = 24, colour = 'foreground', weight = 2 }: IconProps) {
  const colours = useColours()
  const { line, solid }: { line?: string; solid?: string } = ICONS[name]
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {line && (
        <Path
          d={line}
          fill="none"
          stroke={colours[colour]}
          strokeWidth={weight}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
      {solid && <Path d={solid} fill={colours[colour]} />}
    </Svg>
  )
}

interface IconButtonProps extends Omit<PressableProps, 'children' | 'style'>, IconProps {
  /** What a screen reader says. */
  label: string
  style?: ViewStyle
}

/** A button without words, for what everybody knows. A finger has the usual room. */
export function IconButton(props: IconButtonProps) {
  const { name, size, colour, weight, label, style, ...others } = props
  const colours = useColours()
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      android_ripple={{ color: colours['muted-hover'], borderless: true, radius: 22 }}
      style={[
        { minWidth: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
        style,
      ]}
      {...others}
    >
      <Icon {...{ name, size, colour, weight }} />
    </Pressable>
  )
}
