import { createContext, useContext, useState, type ReactNode } from 'react'
import { View } from 'react-native'
import { RADIUS } from './colours'
import { Icon } from './icon'
import { LineButton } from './line-button'
import { Pressable } from './pressable'
import { Sheet, SheetTitle } from './sheet'
import { Switch } from './switch'
import { Text } from './text'

interface GroupProps {
  title: string
  children: ReactNode
}

/** What belongs together, below a small heading. */
export const Group = ({ title, children }: GroupProps) => (
  <View style={{ paddingBottom: 20 }}>
    <Text size="small" isBold tone="muted" accessibilityRole="header">
      {title}
    </Text>
    {children}
  </View>
)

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
  /** What it means. It opens with a press on the name. */
  note: string
  isOn: boolean
  onChange: (isOn: boolean) => void
  /** Stands below what it means. */
  children?: ReactNode
}

/** A setting that is on or off, with its switch in the line itself. */
export function SwitchLine({ name, note, isOn, onChange, children }: SwitchLineProps) {
  const [isOpen, setIsOpen] = useState(useContext(OpenedLine) === name)
  const close = () => setIsOpen(false)
  const control = <Switch label={name} isOn={isOn} onChange={onChange} />
  return (
    <>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: 56 }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`What it means: ${name}`}
          onPress={() => setIsOpen(true)}
          radius={RADIUS.medium}
          inset={{ x: -8 }}
          style={{ flex: 1, minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 6 }}
        >
          <Text isBold style={{ flexShrink: 1 }}>
            {name}
          </Text>
          <Icon name="next" size={18} colour="muted-foreground" />
        </Pressable>
        {control}
      </View>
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
