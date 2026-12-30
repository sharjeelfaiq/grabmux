import { ICONS, type IconName } from '@shared/ui/common/icons'
import type { Ref } from 'react'
import type { HostInstance, PressableProps, ViewStyle } from 'react-native'
import Svg, { Path } from 'react-native-svg'
import { ON_PICTURE, RADIUS, TAG, useColours, type ColourName } from './colours'
import { Ground, Pressable } from './pressable'

interface IconProps {
  name: IconName
  size?: number
  colour?: ColourName | typeof ON_PICTURE
  /** Of its lines. */
  weight?: number
}

/** Only a drawing. What it means is said by the words beside it, or by the button around it. */
export function Icon({ name, size = 24, colour = 'foreground', weight = 2 }: IconProps) {
  const colours = useColours()
  const drawn = colour === ON_PICTURE ? ON_PICTURE : colours[colour]
  const { line, solid }: { line?: string; solid?: string } = ICONS[name]
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {line && (
        <Path
          d={line}
          fill="none"
          stroke={drawn}
          strokeWidth={weight}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
      {solid && <Path d={solid} fill={drawn} />}
    </Svg>
  )
}

interface IconButtonProps extends Omit<PressableProps, 'children' | 'style'>, IconProps {
  ref?: Ref<HostInstance>
  /** What a screen reader says. */
  label: string
  /** Something was chosen behind it, and it has a ground that shows this. */
  isOn?: boolean
  style?: ViewStyle
}

/** A button without words, for what everybody knows. A finger has the usual room. */
export function IconButton(props: IconButtonProps) {
  const { name, size, colour, weight, label, isOn, style, ...others } = props
  const colours = useColours()
  const shape = { radius: 20, pressedRadius: RADIUS.medium }
  const icon = <Icon {...{ name, size, colour, weight }} />
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      ground={colour === ON_PICTURE ? 'picture' : colour === 'background' ? 'dark' : 'page'}
      {...shape}
      inset={4}
      isDrawnInside={isOn}
      style={[
        { minWidth: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
        others.disabled && { opacity: 0.35 },
        style,
      ]}
      {...others}
    >
      {isOn ? (
        <Ground
          {...shape}
          style={{
            ...{ width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
            backgroundColor: colours.chosen,
          }}
        >
          {icon}
        </Ground>
      ) : (
        icon
      )}
    </Pressable>
  )
}

/** Seen on every picture. */
export const CloseOnPicture = ({ onPress }: { onPress: () => void }) => (
  <Pressable
    accessibilityRole="button"
    accessibilityLabel="Close"
    onPress={onPress}
    hitSlop={8}
    ground="picture"
    radius={22}
    style={{
      position: 'absolute',
      top: 12,
      right: 12,
      width: 44,
      height: 44,
      borderRadius: 22,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: TAG,
    }}
  >
    <Svg width={22} height={22} viewBox="0 0 24 24">
      <Path
        d={ICONS.close.line}
        fill="none"
        stroke={ON_PICTURE}
        strokeWidth={2}
        strokeLinecap="round"
      />
    </Svg>
  </Pressable>
)
