import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

/** A small field for a few words or a number. */
export function TextField({ className, ...props }: ComponentProps<'input'>) {
  return (
    <input
      className={cn(
        'h-10 min-w-0 rounded-md border border-input bg-muted px-3 placeholder:text-muted-foreground',
        className,
      )}
      {...props}
    />
  )
}
