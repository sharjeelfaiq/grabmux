import { createContext, useContext, useState, type ReactNode } from 'react'
import { View } from 'react-native'
import { RowButton, RowPair, RowWords } from './group'
import { Icon } from '../icon'
import { LineButton } from './line-button'
import { Sheet, SheetTitle } from '../above/sheet'
import { Switch, SwitchMark } from '../switch'
import { Text } from '../text'

export const Note = ({ children }: { children: ReactNode }) => (
  <Text size="small" tone="muted">
    {children}
  </Text>
)

/** The name of the line that is open at first, because the user was led to it. */
export const OpenedLine = createContext<string | null>(null)

interface SettingLineProps {
  name: string
  /** What is chosen now. */
  value?: string
  children: ReactNode
}

/** One setting. Its choices and what they mean open with a press. */
export function SettingLine({ name, value, children }: SettingLineProps) {
  const [isOpen, setIsOpen] = useState(useContext(OpenedLine) === name)
  const close = () => setIsOpen(false)
  return (
    <>
      <LineButton name={name} value={value} onPress={() => setIsOpen(true)} />
      {isOpen && (
        <Sheet label={name} onClose={close}>
          <SheetTitle title={name} onClose={close} />
          {children}
        </Sheet>
      )}
    </>
  )
}

interface SwitchLineProps {
  name: string
  /** What it means. A single sentence stands below the name, and more opens with a press on the name. */
  note: string
  isOn: boolean
  onChange: (isOn: boolean) => void
  /** Stands below what it means. */
  children?: ReactNode
}
/** About three lines on a phone. */
const ONE_SENTENCE = 120

interface SwitchRowProps extends Pick<SwitchLineProps, 'name' | 'isOn'> {
  note?: string | undefined
  onChange: (isOn: boolean) => unknown
}

/** A row that is the switch as a whole. */
export const SwitchRow = ({ name, note, isOn, onChange }: SwitchRowProps) => (
  <RowButton
    accessibilityRole="switch"
    accessibilityLabel={name}
    accessibilityHint={note}
    accessibilityState={{ checked: isOn }}
    onPress={() => onChange(!isOn)}
  >
    <RowWords name={name} note={note} />
    <SwitchMark isOn={isOn} />
  </RowButton>
)

/** A setting that is on or off, with its switch in the line itself. */
export function SwitchLine({ name, note, isOn, onChange, children }: SwitchLineProps) {
  const [isOpen, setIsOpen] = useState(useContext(OpenedLine) === name)
  const close = () => setIsOpen(false)
  const control = <Switch label={name} isOn={isOn} onChange={onChange} />
  return (
    <>
      {children || note.length > ONE_SENTENCE ? (
        <RowPair control={control}>
          <RowButton
            accessibilityRole="button"
            accessibilityLabel={`What it means: ${name}`}
            onPress={() => setIsOpen(true)}
            isPart
          >
            <RowWords name={name} />
            <Icon name="next" size={18} colour="muted-foreground" />
          </RowButton>
        </RowPair>
      ) : (
        <SwitchRow {...{ name, note, isOn, onChange }} />
      )}
      {isOpen && (
        <Sheet label={name} onClose={close}>
          <SheetTitle title={name} onClose={close} />
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
            <Text style={{ flex: 1 }}>{note}</Text>
            {control}
          </View>
          {children}
        </Sheet>
      )}
    </>
  )
}
