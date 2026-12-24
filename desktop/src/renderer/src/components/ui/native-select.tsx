import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

// From shadcn/ui, with the colours and sizes of the Grabmux design.
export function NativeSelect({ className, ...props }: ComponentProps<'select'>) {
  return (
    <select
      className={cn('min-h-9 rounded-md border border-input bg-card px-2 py-1', className)}
      {...props}
    />
  )
}
