import { TextInput, type TextInputProps } from 'react-native'
import { RADIUS, useColours } from './colours'
import { SIZES } from './text'

/** A small field for a few words or a number. */
export function TextField({ style, ...props }: TextInputProps) {
  const colours = useColours()
  return (
    <TextInput
      placeholderTextColor={colours['muted-foreground']}
      selectionColor={colours.ring}
      style={[
        {
          minHeight: 48,
          paddingHorizontal: 12,
          borderWidth: 1,
          borderRadius: RADIUS.medium,
          borderColor: colours.input,
          color: colours.foreground,
          fontFamily: 'Figtree-Regular',
          fontSize: SIZES.normal.fontSize,
        },
        style,
      ]}
      {...props}
    />
  )
}
