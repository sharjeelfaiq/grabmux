import type { ReactNode } from 'react'
import { Pressable, View, type ViewStyle } from 'react-native'
import Svg, { Path } from 'react-native-svg'
import { RADIUS, useColours } from './colours'
import { Released } from './released'
import { Text } from './text'

/** Only a drawing. The row around it is the control. */
export function Mark({ isChosen, isRound }: { isChosen: boolean; isRound: boolean }) {
  const colours = useColours()
  return (
    <View
      style={{
        width: 24,
        height: 24,
        borderWidth: isChosen ? 0 : 2,
        borderRadius: isRound ? 12 : RADIUS.small,
        borderColor: colours.input,
        backgroundColor: isChosen ? colours.mark : undefined,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {isChosen && isRound && (
        <View
          style={{
            width: 9,
            height: 9,
            borderRadius: 5,
            backgroundColor: colours['mark-foreground'],
          }}
        />
      )}
      {isChosen && !isRound && (
        <Svg width={14} height={11} viewBox="0 0 14 11">
          <Path
            d="M1.5 5.5 5 9l7.5-7.5"
            fill="none"
            stroke={colours['mark-foreground']}
            strokeWidth={2.5}
          />
        </Svg>
      )}
    </View>
  )
}

/** The same on a picture, where it has to be seen on every ground. */
export function PictureMark({ isChosen }: { isChosen: boolean }) {
  const colours = useColours()
  return (
    <View
      style={{
        width: 26,
        height: 26,
        borderWidth: isChosen ? 0 : 2,
        borderRadius: 13,
        borderColor: '#ffffff',
        backgroundColor: isChosen ? colours.primary : 'rgba(10, 12, 11, 0.45)',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {isChosen && (
        <Svg width={14} height={11} viewBox="0 0 14 11">
          <Path
            d="M1.5 5.5 5 9l7.5-7.5"
            fill="none"
            stroke={colours['primary-foreground']}
            strokeWidth={2.5}
          />
        </Svg>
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
  /** One of grouped rows. */
  isRow?: boolean
  style?: ViewStyle
}

/** A radio button or a checkbox together with its text. All of it can be touched. */
export function Choice({ isChosen, onChoose, label, isMany, isRow, children, style }: ChoiceProps) {
  const colours = useColours()
  return (
    <Pressable
      accessibilityRole={isMany ? 'checkbox' : 'radio'}
      accessibilityState={{ checked: isChosen }}
      accessibilityLabel={label}
      onPress={onChoose}
      style={[
        { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48, paddingVertical: 8 },
        isRow && {
          minHeight: 56,
          paddingHorizontal: 16,
          borderRadius: isChosen ? RADIUS.large : RADIUS.inner,
          backgroundColor: isChosen ? colours.chosen : colours.row,
        },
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

/** A few choices on one line, all in view. */
export function RadioChoices<T>({ label, choices, chosen, onChange }: RadioChoicesProps<T>) {
  const colours = useColours()
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
      style={{
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 2,
      }}
    >
      {choices.map((choice) => {
        const isChosen = choice.value === chosen
        return (
          <Pressable
            key={choice.label}
            accessibilityRole="radio"
            accessibilityState={{ checked: isChosen }}
            onPress={() => onChange(choice.value)}
            style={({ pressed }) => ({
              flexGrow: 1,
              minHeight: 48,
              alignItems: 'center',
              justifyContent: 'center',
              paddingHorizontal: 12,
              borderRadius: isChosen ? RADIUS.full : RADIUS.small,
              backgroundColor: isChosen
                ? colours.foreground
                : pressed
                  ? colours['muted-hover']
                  : colours.row,
            })}
          >
            {({ pressed }) => (
              <>
                {!isChosen && (
                  <Released
                    isPressed={pressed}
                    colour={colours['muted-hover']}
                    radius={RADIUS.medium}
                  />
                )}
                <Text isBold tone={isChosen ? 'onChosen' : 'normal'}>
                  {choice.label}
                </Text>
              </>
            )}
          </Pressable>
        )
      })}
    </View>
  )
}
