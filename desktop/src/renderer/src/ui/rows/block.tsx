import type { ComponentProps, ReactNode } from 'react'
import { cn } from '@/lib/utils'

/** Rows that belong together. The block is rounder than each of them, and cuts off their corners at its ends. */
export const BLOCK = 'rows flex flex-col gap-0.5 overflow-clip rounded-lg'

/** On the toned ground a row is light. On the plain page it is toned itself. */
export const ROW = 'rounded-xs bg-muted in-[.bg-ground]:bg-row'

export const Block = ({ className, ...props }: ComponentProps<'div'>) => (
  <div className={cn(BLOCK, className)} {...props} />
)

interface RowBoxProps {
  as?: 'div' | 'li'
  className?: string
  children: ReactNode
}

/** A row that is no button itself. */
export const RowBox = ({ as: Box = 'div', className, children }: RowBoxProps) => (
  <Box className={cn(ROW, 'on-row')}>
    <div className={cn('px-4 py-3.5', className)}>{children}</div>
  </Box>
)

/** The toned ground of a page with blocks. Its corners go around theirs. */
export const PANE = 'flex min-w-0 flex-col gap-3 rounded-xl bg-ground p-3'
