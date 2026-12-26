import { useState } from 'react'
import { Pressable, View } from 'react-native'
import Svg, { Path } from 'react-native-svg'
import { Choice } from './choice'
import { RADIUS, useColours } from './colours'
import { Dialog } from './dialog'
import { Released } from './released'
import { Text } from './text'

interface SelectProps<T> {
  label: string
  options: readonly { value: T; label: string }[]
  value: T
  onChange: (value: T) => void
}

/** A list that opens when touched, for more choices than fit on the page. */
export function Select<T extends string | number>(props: SelectProps<T>) {
  const { label, options, value, onChange } = props
  const colours = useColours()
  const [isOpen, setIsOpen] = useState(false)
  const chosen = options.find((option) => option.value === value)?.label ?? ''
  return (
    <>
      <Pressable
        accessibilityRole="combobox"
        accessibilityLabel={`${label}: ${chosen}`}
        accessibilityState={{ expanded: isOpen }}
        onPress={() => setIsOpen(true)}
        style={({ pressed }) => ({
          flexDirection: 'row',
          alignItems: 'center',
          gap: 8,
          minHeight: 48,
          paddingHorizontal: 12,
          borderWidth: 1,
          borderRadius: RADIUS.medium,
          borderColor: colours.input,
          backgroundColor: pressed ? colours['muted-hover'] : colours.muted,
        })}
      >
        {({ pressed }) => (
          <>
            <Released isPressed={pressed} colour={colours['muted-hover']} radius={RADIUS.medium} />
            <Text isBold style={{ flexShrink: 1, flexGrow: 1 }}>
              {chosen}
            </Text>
            <Svg width={12} height={8} viewBox="0 0 12 8">
              <Path d="M1 1.5l5 5 5-5" fill="none" stroke={colours.foreground} strokeWidth={1.5} />
            </Svg>
          </>
        )}
      </Pressable>
      {isOpen && (
        <Dialog title={label} onClose={() => setIsOpen(false)}>
          <View accessibilityRole="radiogroup">
            {options.map((option) => (
              <Choice
                key={option.value}
                isChosen={option.value === value}
                onChoose={() => {
                  setIsOpen(false)
                  onChange(option.value)
                }}
              >
                <Text style={{ flex: 1 }}>{option.label}</Text>
              </Choice>
            ))}
          </View>
        </Dialog>
      )}
    </>
  )
}
