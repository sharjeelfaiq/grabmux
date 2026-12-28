import { createContext, useContext, useState, type ReactNode } from 'react'
import { Pressable, View } from 'react-native'
import { RADIUS, useRowColour } from './colours'
import { LineButton } from './line-button'
import { Sheet, SheetTitle } from './sheet'
import { Switch } from './switch'
import { Text } from './text'

interface GroupProps {
  title: string
  children: ReactNode
}

/** Rows that belong together: thin gaps between them, and round only on the outside. */
export const Rows = ({ children }: { children: ReactNode }) => (
  <View style={{ gap: 2, borderRadius: RADIUS.large, overflow: 'hidden' }}>{children}</View>
)

/** What belongs together, below a small heading. */
export const Group = ({ title, children }: GroupProps) => (
  <View style={{ gap: 8 }}>
    <Text size="small" isBold tone="muted" accessibilityRole="header" style={{ paddingLeft: 16 }}>
      {title}
    </Text>
    <Rows>{children}</Rows>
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
  const row = useRowColour()
  const control = <Switch label={name} isOn={isOn} onChange={onChange} />
  return (
    <>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 16,
          minHeight: 56,
          paddingHorizontal: 16,
          borderRadius: RADIUS.inner,
          backgroundColor: row.rest,
        }}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`What it means: ${name}`}
          onPress={() => setIsOpen(true)}
          style={{ flex: 1, minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 6 }}
        >
          <Text isBold style={{ flexShrink: 1 }}>
            {name}
          </Text>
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
