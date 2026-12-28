import { useRef, useState, type Ref } from 'react'
import type { HostInstance, PressableProps } from 'react-native'
import Svg, { Path } from 'react-native-svg'
import { AtButton, placeOf, type Place } from './above/at-button'
import { Sheet, SheetRoom, SheetTitle } from './above/sheet'
import { Tick } from './choice'
import { RADIUS, useColours, useRaised } from './colours'
import { Pressable } from './pressable'
import { RowButton, Rows } from './rows/group'
import { Text } from './text'

interface FieldProps extends Pick<PressableProps, 'accessibilityRole' | 'accessibilityState'> {
  ref?: Ref<HostInstance>
  label: string
  value: string
  onPress: () => void
}

/** Shows what is chosen, and opens what there is to choose. */
export function ValueField({ label, value, ...others }: FieldProps) {
  const colours = useColours()
  return (
    <Pressable
      accessibilityLabel={`${label}: ${value}`}
      radius={RADIUS.medium}
      hasGround
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        minHeight: 48,
        paddingHorizontal: 12,
        borderWidth: 1,
        borderRadius: RADIUS.medium,
        borderColor: colours.input,
        backgroundColor: useRaised(),
      }}
      {...others}
    >
      <Text isBold style={{ flexShrink: 1, flexGrow: 1 }}>
        {value}
      </Text>
      <Svg width={12} height={8} viewBox="0 0 12 8">
        <Path d="M1 1.5l5 5 5-5" fill="none" stroke={colours.foreground} strokeWidth={1.5} />
      </Svg>
    </Pressable>
  )
}

/** So many are a menu at the field, from docs/design. More are a panel. */
const MOST_IN_MENU = 7

interface SelectProps<T> {
  label: string
  options: readonly { value: T; label: string }[]
  value: T
  onChange: (value: T) => void
}

/** A list that opens when touched, for more choices than fit on the page. */
export function Select<T extends string | number>(props: SelectProps<T>) {
  const { label, options, value, onChange } = props
  const { foreground } = useColours()
  const field = useRef<HostInstance>(null)
  const [opened, setOpened] = useState<{ place: Place | null } | null>(null)
  const close = () => setOpened(null)
  const isMenu = options.length <= MOST_IN_MENU
  const rows = (
    <Rows accessibilityRole="radiogroup" accessibilityLabel={label}>
      {options.map((option) => {
        const isChosen = option.value === value
        return (
          <RowButton
            key={option.value}
            isLow
            isChosen={isChosen}
            accessibilityRole="radio"
            accessibilityState={{ checked: isChosen }}
            onPress={() => {
              close()
              onChange(option.value)
            }}
          >
            <Text isBold style={{ flex: 1 }}>
              {option.label}
            </Text>
            {isChosen && <Tick colour={foreground} />}
          </RowButton>
        )
      })}
    </Rows>
  )
  return (
    <>
      <ValueField
        ref={field}
        accessibilityRole="combobox"
        accessibilityState={{ expanded: opened !== null }}
        label={label}
        value={options.find((option) => option.value === value)?.label ?? ''}
        onPress={() => setOpened({ place: isMenu ? placeOf(field.current) : null })}
      />
      {opened?.place ? (
        <AtButton isAsWide place={opened.place} label={label} onClose={close}>
          {rows}
        </AtButton>
      ) : (
        opened && (
          // The field can stand in another panel, which stays open below.
          <SheetRoom>
            <Sheet label={label} onClose={close}>
              <SheetTitle title={label} onClose={close} />
              {rows}
            </Sheet>
          </SheetRoom>
        )
      )}
    </>
  )
}
