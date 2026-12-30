import { useState, type ReactNode } from 'react'
import { TextInput, View, type TextInputProps } from 'react-native'
import { useColours, useRaised } from './colours'
import { Named } from './layout'
import { Alert, SIZES } from './text'

/** Every field that somebody has to find has a line around it, from docs/design. */
export const FIELD = { minHeight: 56, borderRadius: 28, borderWidth: 1, paddingHorizontal: 20 }
/** While somebody writes. */
const LINE = 2

/** What is written in any field. */
export function useWriting() {
  const colours = useColours()
  return {
    placeholderTextColor: colours['muted-foreground'],
    selectionColor: colours.ring,
    style: {
      color: colours.foreground,
      fontFamily: 'GoogleSans-Regular',
      fontSize: SIZES.normal.fontSize,
    },
  }
}

interface FieldProps extends Omit<TextInputProps, 'accessibilityLabel' | 'accessibilityHint'> {
  /** Stands above it and stays there. */
  label: string
  /** For a screen reader, where only the place on the page says what is meant. */
  spoken?: string
  /** Stands directly below it, and says how to repair it. */
  problem?: string | null | false | undefined
  /** Its button. */
  beside?: ReactNode
}

/** A field for a few words or a number, with its name. */
export function TextField(props: FieldProps) {
  const { label, spoken = label, problem, beside, onFocus, onBlur, ...others } = props
  const colours = useColours()
  const { style, ...writing } = useWriting()
  const backgroundColor = useRaised()
  const [isFocused, setIsFocused] = useState(false)
  const line = isFocused ? LINE : FIELD.borderWidth
  return (
    <Named name={label}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
        <TextInput
          accessibilityLabel={spoken}
          accessibilityHint={problem || undefined}
          onFocus={(event) => {
            setIsFocused(true)
            onFocus?.(event)
          }}
          onBlur={(event) => {
            setIsFocused(false)
            onBlur?.(event)
          }}
          {...writing}
          style={{
            ...FIELD,
            ...style,
            // With large text, the button goes below.
            ...{ flexGrow: 1, flexShrink: 1, flexBasis: 120, minWidth: 0 },
            borderWidth: line,
            // The words stay where they are when the line gets thicker.
            paddingHorizontal: FIELD.paddingHorizontal - line,
            paddingVertical: 14 - line,
            borderColor: problem ? colours.destructive : isFocused ? colours.ring : colours.input,
            backgroundColor,
          }}
          {...others}
        />
        {beside}
      </View>
      {problem && <Alert size="small">{problem}</Alert>}
    </Named>
  )
}
