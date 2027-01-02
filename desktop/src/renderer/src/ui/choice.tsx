import type { ComponentProps, ReactNode } from 'react'
import { cn } from '@/lib/utils'

/** Grows in when something is chosen, and fades when it no longer is. Its class is in motion.css. */
export const growing = (isOn: boolean) => ({ 'data-off': isOn ? undefined : '' })

/** The tick that all marks and chips share, in the colour of the words around it. */
export const TickSign = ({ className, ...props }: ComponentProps<'svg'>) => (
  <svg
    width="14"
    height="14"
    viewBox="0 0 14 14"
    aria-hidden
    className={cn('shrink-0', className)}
    {...props}
  >
    <path d="M2 7.5 5.5 11 12 3.5" fill="none" stroke="currentColor" strokeWidth="2.4" />
  </svg>
)

/** Only a drawing. The row around it is the control. */
export const RadioMark = ({ isChosen }: { isChosen: boolean }) => (
  <span
    aria-hidden
    className={cn(
      'pointer-events-none grid size-5 shrink-0 place-items-center rounded-full border-2',
      isChosen ? 'border-mark bg-mark' : 'border-input',
    )}
  >
    <span {...growing(isChosen)} className="grows size-2 rounded-full bg-mark-foreground" />
  </span>
)

/** The control itself, which lies unseen over its mark. */
const UNSEEN = 'inner absolute inset-0 size-full cursor-pointer opacity-0'

interface TickProps {
  checked: boolean
  onChange: (checked: boolean) => void
}

/** What answers the pointer around a mark, while it is over anything of its row or presses it. */
const ROUND =
  'relative before:pointer-events-none before:absolute before:-inset-2.5 before:rounded-full group-hover/row:before:bg-foreground/8 group-active/row:before:bg-foreground/12'

/** A box to tick. The label around it names it, and has the class group/row. */
export const Tick = ({ checked, onChange }: TickProps) => (
  <span className={ROUND}>
    <span className="grid size-5 shrink-0 place-items-center rounded-xs border-2 border-input text-mark-foreground has-checked:border-mark has-checked:bg-mark">
      <input
        type="checkbox"
        checked={checked}
        onChange={({ target }) => onChange(target.checked)}
        className={UNSEEN}
      />
      <TickSign {...growing(checked)} className="grows" />
    </span>
  </span>
)

/**
 * A row from which one or several are chosen. All of it can be pressed, and all of it says that it is chosen.
 * Those that belong together stand in a <Block>, and one alone is a block itself.
 */
const ROW =
  'group/row flex min-h-12 cursor-pointer items-center gap-3 rounded-lg bg-muted px-4 py-2 in-[.menu]:min-h-9 [.rows>&]:rounded-xs [li>&]:rounded-xs hover:bg-muted-hover has-checked:bg-chosen'

interface RowProps {
  className?: string
  children: ReactNode
}

/** Any number of these can be ticked. */
export const TickRow = ({ checked, onChange, className, children }: TickProps & RowProps) => (
  <label className={cn(ROW, className)}>
    <Tick checked={checked} onChange={onChange} />
    {children}
  </label>
)

interface RadioProps extends RowProps {
  /** The same for all of a group. */
  name: string
  isChosen: boolean
  onChoose: () => void
  /** For screen readers, where the words in it have no commas between them. */
  label?: string
}

/** One line of a list from which only one can be chosen. */
export const Radio = ({ name, isChosen, onChoose, label, className, children }: RadioProps) => (
  <label className={cn(ROW, className)}>
    <span className={ROUND}>
      <input
        type="radio"
        name={name}
        aria-label={label}
        checked={isChosen}
        onChange={onChoose}
        className={UNSEEN}
      />
      <RadioMark isChosen={isChosen} />
    </span>
    {children}
  </label>
)
