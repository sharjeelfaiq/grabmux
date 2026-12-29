import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

interface RadioProps {
  /** The same for all of a group. */
  name: string
  isChosen: boolean
  onChoose: () => void
  /** For screen readers, where the words in it have no commas between them. */
  label?: string
  className?: string
  children: ReactNode
}

/** One line of a list from which only one can be chosen. */
export const Radio = ({ name, isChosen, onChoose, label, className, children }: RadioProps) => (
  <label className={cn('flex min-h-11 cursor-pointer items-center gap-3', className)}>
    <input
      type="radio"
      name={name}
      aria-label={label}
      checked={isChosen}
      onChange={onChoose}
      className="inner size-5 shrink-0 accent-foreground"
    />
    {children}
  </label>
)
