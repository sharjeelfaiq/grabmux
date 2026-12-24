import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

// From shadcn/ui, with the colours and sizes of the Grabmux design.
export function Input({ className, ...props }: ComponentProps<'input'>) {
  return (
    <input
      className={cn(
        'min-h-10 min-w-0 rounded-md border border-input bg-card px-3 py-2 placeholder:text-muted-foreground aria-invalid:border-destructive',
        className,
      )}
      {...props}
    />
  )
}
