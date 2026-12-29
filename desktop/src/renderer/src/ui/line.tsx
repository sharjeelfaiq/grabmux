import {
  createContext,
  useContext,
  useId,
  useState,
  type ComponentProps,
  type ReactNode,
} from 'react'
import { BLOCK, RowBox } from './block'
import { Arrow, LineButton, PRESSED_LINE } from './line-button'
import { Switch } from './switch'

export const Note = ({ children }: { children: ReactNode }) => (
  <p className="max-w-[62ch] text-sm text-muted-foreground">{children}</p>
)

interface UnfoldedProps {
  id?: string
  children?: ReactNode
  /** Rows below it, for a list that belongs to the line. */
  rows?: ReactNode
}

/** What has unfolded are the next rows of the block. */
export const Unfolded = ({ id, children, rows }: UnfoldedProps) => (
  <div id={id} className="unfolds flex shrink-0 flex-col gap-0.5">
    {children && <RowBox className="space-y-4 pb-5 wrap-anywhere">{children}</RowBox>}
    {rows}
  </div>
)

/** An open line is a block of its own with what has unfolded, so it is round at both ends. */
export const unfolding = (isOpen: boolean) => (isOpen ? `shrink-0 ${BLOCK}` : 'shrink-0')

/** The name of the line that is open at first, because the user was led to it. */
export const OpenedLine = createContext<string | null>(null)

interface SettingLineProps {
  name: string
  /** What is chosen now. */
  value?: string | undefined
  children: ReactNode
  rows?: ReactNode
}

/** One setting. Its choices and what they mean unfold below it. */
export function SettingLine({ name, value, children, rows }: SettingLineProps) {
  const [isOpen, setIsOpen] = useState(useContext(OpenedLine) === name)
  const id = useId()
  return (
    <section aria-label={name} className={unfolding(isOpen)}>
      <LineButton
        name={name}
        value={value}
        aria-expanded={isOpen}
        aria-controls={id}
        onClick={() => setIsOpen(!isOpen)}
      />
      {isOpen && (
        <Unfolded id={id} rows={rows}>
          {children}
        </Unfolded>
      )}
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
    <section aria-label={name} className={unfolding(isOpen)}>
      <div className="relative">
        <button
          type="button"
          aria-label={`What it means: ${name}`}
          aria-expanded={isOpen}
          aria-controls={id}
          onClick={() => setIsOpen(!isOpen)}
          className={PRESSED_LINE}
        >
          <span className="flex-1 py-1.5 pr-20 font-semibold">{name}</span>
          <Arrow to="down" />
        </button>
        {/* The thin line parts what switches from what only explains. */}
        <span className="pointer-events-none absolute inset-y-0 right-12 flex items-center gap-3.5">
          <span className="pointer-events-auto h-8">
            <Switch label={name} isOn={isOn} onChange={onChange} />
          </span>
          <span className="h-6 border-l border-foreground/20" />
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

export const Problem = (props: ComponentProps<'p'>) => (
  <p role="alert" className="text-destructive" {...props} />
)

export const Buttons = ({ children }: { children: ReactNode }) => (
  <div className="flex flex-wrap gap-2">{children}</div>
)
