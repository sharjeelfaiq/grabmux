import type { ReactNode } from 'react'
import { Pressable, View, type ViewStyle } from 'react-native'
import { useColours } from './colours'
import { Wrap } from './layout'
import { Text } from './text'

/** Only a drawing. The row around it is the control. */
export function Mark({ isChosen, isRound }: { isChosen: boolean; isRound: boolean }) {
  const colours = useColours()
  return (
    <View
      style={{
        width: 20,
        height: 20,
        borderWidth: 2,
        borderRadius: isRound ? 10 : 3,
        borderColor: isChosen ? colours.mark : colours.input,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {isChosen && (
        <View
          style={{
            width: 10,
            height: 10,
            borderRadius: isRound ? 5 : 1,
            backgroundColor: colours.mark,
          }}
        />
      )}
    </View>
  )
}

interface ChoiceProps {
  isChosen: boolean
  onChoose: () => void
  label?: string
  /** A checkbox instead of a radio button. */
  isMany?: boolean
  children: ReactNode
  style?: ViewStyle
}

/** A radio button or a checkbox together with its text. All of it can be touched. */
export function Choice({ isChosen, onChoose, label, isMany, children, style }: ChoiceProps) {
  return (
    <Pressable
      accessibilityRole={isMany ? 'checkbox' : 'radio'}
      accessibilityState={{ checked: isChosen }}
      accessibilityLabel={label}
      onPress={onChoose}
      style={[
        { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48, paddingVertical: 8 },
        style,
      ]}
    >
      <Mark isChosen={isChosen} isRound={!isMany} />
      {children}
    </Pressable>
  )
}

interface RadioChoicesProps<T> {
  /** Names the group for screen readers. */
  label: string
  choices: readonly { value: T; label: string }[]
  chosen: T
  onChange: (value: T) => void
}

/** A few choices, all in view. */
export function RadioChoices<T>({ label, choices, chosen, onChange }: RadioChoicesProps<T>) {
  return (
    <Wrap
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
      style={{ columnGap: 24, rowGap: 0 }}
    >
      {choices.map((choice) => (
        <Choice
          key={choice.label}
          isChosen={choice.value === chosen}
          onChoose={() => onChange(choice.value)}
        >
          <Text style={{ flexShrink: 1 }}>{choice.label}</Text>
        </Choice>
      ))}
    </Wrap>
  )
}
