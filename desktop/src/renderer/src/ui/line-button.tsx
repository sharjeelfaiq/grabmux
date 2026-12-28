import type { ComponentProps } from 'react'
import { Icon } from './icon'
import { cn } from '@/lib/utils'

/** The room that a line has, and the ground below it when it is pointed at. */
export const LINE = 'flex min-h-13 w-full items-center gap-4 rounded-xs active:rounded-lg px-4 text-left'

interface LineTextProps {
  name: string
  /** What is chosen now, or how many there are. */
  value?: string | undefined
}

export const LineText = ({ name, value }: LineTextProps) => (
  <>
    <span className="shrink-0 font-semibold">{name}</span>{' '}
    <span className="min-w-0 flex-1 truncate text-right text-muted-foreground tabular-nums">
      {value}
    </span>
  </>
)

/** A line that opens something: its name on the left, and what is chosen on the right. */
export function LineButton({
  name,
  value,
  className,
  ...props
}: ComponentProps<'button'> & LineTextProps) {
  return (
    <button type="button" className={cn(LINE, 'group bg-(--row) hover:bg-(--row-hover)', className)} {...props}>
      <LineText name={name} value={value} />
      <Icon
        name="next"
        className="size-4.5 text-muted-foreground transition-[rotate] duration-(--motion-short) group-aria-expanded:rotate-90"
      />
    </button>
  )
}
