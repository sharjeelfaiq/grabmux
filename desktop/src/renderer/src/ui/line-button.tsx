import type { ComponentProps } from 'react'
import { Icon } from './icon'
import { ROW } from './rows/block'
import { cn } from '@/lib/utils'

/** The room that a line has, and its ground. */
export const LINE = `${ROW} flex min-h-13 w-full items-center gap-4 px-4 text-left`
/** The ring of the keyboard is inside, because the block cuts off what lies around it. */
export const PRESSED_LINE = `${LINE} group hover:bg-muted-hover focus-visible:shadow-none focus-visible:-outline-offset-2 in-[.bg-ground]:hover:bg-row-hover`

interface LineTextProps {
  name: string
  /** What is chosen now, or how many there are. */
  value?: string | undefined
}

export const LineText = ({ name, value }: LineTextProps) => (
  <span className="flex min-w-0 flex-1 items-center gap-x-4 slim:flex-col slim:items-start slim:py-2">
    <span className="shrink-0 font-semibold slim:shrink">{name}</span>{' '}
    <span className="min-w-0 flex-1 truncate text-right text-muted-foreground tabular-nums empty:hidden slim:max-w-full slim:text-left slim:text-sm">
      {value}
    </span>
  </span>
)

/** Down unfolds what is here, to the right is a page or a panel, and outwards is another program. */
export const Arrow = ({ to }: { to: 'down' | 'next' | 'outside' }) => (
  <Icon
    name={to}
    className="size-4.5 text-muted-foreground transition-[rotate] duration-(--motion-short) group-aria-expanded:rotate-180"
  />
)

type LineButtonProps = ComponentProps<'button'> &
  LineTextProps & {
    /** Opens the browser or another program. */
    isOutside?: boolean
  }

/** A line that opens something: its name on the left, and what is chosen on the right. */
export function LineButton({ name, value, isOutside, className, ...props }: LineButtonProps) {
  const unfolds = props['aria-expanded'] !== undefined
  return (
    <button type="button" className={cn(PRESSED_LINE, className)} {...props}>
      <LineText name={name} value={value} />
      <Arrow to={isOutside ? 'outside' : unfolds ? 'down' : 'next'} />
    </button>
  )
}
