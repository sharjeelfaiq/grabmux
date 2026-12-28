import { useRef, useState, type ReactNode, type Ref } from 'react'
import type { HostInstance, PressableProps } from 'react-native'
import Svg, { Path } from 'react-native-svg'
import { AtButton, placeOf, type Place } from './above/at-button'
import { Sheet, SheetTitle } from './above/sheet'
import { SheetRoom } from './above/sheet-room'
import { Tick } from './choice'
import { useColours, useRaised } from './colours'
import { Pressable } from './pressable'
import { RowButton, Rows, RowWords } from './rows/group'
import { Text } from './text'
import { FIELD } from './text-field'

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
      radius={FIELD.borderRadius}
      hasGround
      style={{
        ...FIELD,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        borderColor: colours.input,
        backgroundColor: useRaised(),
      }}
      {...others}
    >
      <Text isBold style={{ flexShrink: 1, flexGrow: 1 }}>
        {value}
      </Text>
      <Down />
    </Pressable>
  )
}

/** The same as a row of a group: the name, and below it what is chosen. */
const ValueRow = ({ label, value, ...others }: FieldProps) => (
  <RowButton accessibilityLabel={`${label}: ${value}`} {...others}>
    <RowWords name={label} note={value} />
    <Down />
  </RowButton>
)

/** What there is to choose opens below. */
const Down = () => (
  <Svg width={12} height={8} viewBox="0 0 12 8">
    <Path d="M1 1.5l5 5 5-5" fill="none" stroke={useColours().foreground} strokeWidth={1.5} />
  </Svg>
)

/** So many are a menu at the field, from docs/design. More are a panel. */
const MOST_IN_MENU = 7

interface SelectProps<T> {
  label: string
  options: readonly { value: T; label: string }[]
  value: T
  onChange: (value: T) => void
  /** Something that is said after what is chosen. */
  about?: string | null
}

/** A list that opens when touched, for more choices than fit on the page. */
export const Select = <T,>(props: SelectProps<T>) => <Opening {...props} shown={ValueField} />
/** The same in a group of rows. */
export const SelectRow = <T,>(props: SelectProps<T>) => <Opening {...props} shown={ValueRow} />

interface OpeningProps<T> extends SelectProps<T> {
  shown: (props: FieldProps) => ReactNode
}
function Opening<T>({ label, options, value, onChange, about, shown: Shown }: OpeningProps<T>) {
  const { foreground } = useColours()
  const field = useRef<HostInstance>(null)
  const [opened, setOpened] = useState<{ place: Place | null } | null>(null)
  const close = () => setOpened(null)
  const isMenu = options.length <= MOST_IN_MENU
  const chosen = options.find((option) => option.value === value)
  const rows = (
    <Rows accessibilityRole="radiogroup" accessibilityLabel={label}>
      {options.map((option) => {
        const isChosen = option.value === value
        return (
          <RowButton
            key={option.label}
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
      <Shown
        ref={field}
        accessibilityRole="combobox"
        accessibilityState={{ expanded: opened !== null }}
        label={label}
        value={[chosen?.label, about].filter(Boolean).join(', ')}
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
