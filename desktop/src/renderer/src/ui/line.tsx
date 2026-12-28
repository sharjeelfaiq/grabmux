import { createContext, useContext, useId, useState, type ReactNode } from 'react'
import { Icon } from './icon'
import { LINE, LineButton } from './line-button'
import { Switch } from './switch'

export const Note = ({ children }: { children: ReactNode }) => (
  <p className="max-w-[62ch] text-sm text-muted-foreground">{children}</p>
)

const Unfolded = ({ id, children }: { id: string; children: ReactNode }) => (
  <div id={id} className="unfolds mt-0.5 space-y-4 rounded-xs bg-(--row) px-4 pt-4 pb-6 wrap-anywhere">
    {children}
  </div>
)

/** The name of the line that is open at first, because the user was led to it. */
export const OpenedLine = createContext<string | null>(null)

interface SettingLineProps {
  name: string
  /** What is chosen now. */
  value?: string | undefined
  children: ReactNode
}

/** One setting. Its choices and what they mean unfold below it. */
export function SettingLine({ name, value, children }: SettingLineProps) {
  const [isOpen, setIsOpen] = useState(useContext(OpenedLine) === name)
  const id = useId()
  return (
    <section aria-label={name}>
      <LineButton
        name={name}
        value={value}
        aria-expanded={isOpen}
        aria-controls={id}
        onClick={() => setIsOpen(!isOpen)}
      />
      {isOpen && <Unfolded id={id}>{children}</Unfolded>}
    </section>
  )
}

interface SwitchLineProps {
  name: string
  /** What it means. It unfolds with a press on the line. */
  note: string
  isOn: boolean
  onChange: (isOn: boolean) => void
  /** Stands below what it means. */
  children?: ReactNode
}

/** A setting that is on or off, with its switch in the line itself. */
export function SwitchLine({ name, note, isOn, onChange, children }: SwitchLineProps) {
  const [isOpen, setIsOpen] = useState(useContext(OpenedLine) === name)
  const id = useId()
  return (
    <section aria-label={name}>
      <div className="relative rounded-xs bg-(--row) hover:bg-(--row-hover)">
        <button
          type="button"
          aria-label={`What it means: ${name}`}
          aria-expanded={isOpen}
          aria-controls={id}
          onClick={() => setIsOpen(!isOpen)}
          className={`${LINE} group`}
        >
          <span className="flex-1 pr-14 font-semibold">{name}</span>
          <Icon
            name="next"
            className="size-4.5 text-muted-foreground transition-[rotate] duration-(--motion-short) group-aria-expanded:rotate-90"
          />
        </button>
        <span className="absolute top-3 right-11 h-7">
          <Switch label={name} isOn={isOn} onChange={onChange} />
        </span>
      </div>
      {isOpen && (
        <Unfolded id={id}>
          <Note>{note}</Note>
          {children}
        </Unfolded>
      )}
    </section>
  )
}

interface RowProps {
  name: string
  note?: ReactNode
  /** Stands on the right, or below where there is no room. */
  control?: ReactNode
  children?: ReactNode
}

/** One of several choices behind a line. */
export const Row = ({ name, note, control, children }: RowProps) => (
  <section aria-label={name} className="space-y-1.5">
    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
      <h3 className="font-semibold">{name}</h3>
      {control}
    </div>
    {children}
    {note && <Note>{note}</Note>}
  </section>
)

interface SwitchRowProps {
  name: string
  note?: string
  isOn: boolean
  onChange: (isOn: boolean) => unknown
}

export const SwitchRow = ({ name, note, isOn, onChange }: SwitchRowProps) => (
  <Row
    name={name}
    note={note}
    control={<Switch label={name} isOn={isOn} onChange={(isOn) => void onChange(isOn)} />}
  />
)

export const Problem = ({ children }: { children: ReactNode }) => (
  <p role="alert" className="text-destructive">
    {children}
  </p>
)

export const Buttons = ({ children }: { children: ReactNode }) => (
  <div className="flex flex-wrap gap-2">{children}</div>
)
