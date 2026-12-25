import { cva, type VariantProps } from 'class-variance-authority'
import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

// From shadcn/ui, with the colours and sizes of the Grabmux design.
const buttonVariants = cva(
  'min-h-9 shrink-0 rounded-md px-3.5 py-1.5 font-semibold whitespace-nowrap disabled:bg-muted disabled:text-muted-foreground',
  {
    variants: {
      variant: {
        default: 'bg-primary text-primary-foreground hover:bg-primary-hover',
        quiet: 'bg-muted hover:bg-muted-hover',
        // For what is seldom needed, so that it does not compete with the other buttons.
        link: 'px-0 font-normal underline underline-offset-3 hover:text-muted-foreground disabled:bg-transparent disabled:no-underline',
      },
      size: {
        normal: '',
        /** The one step that a panel is for. */
        large: 'min-h-13 flex-1 px-6 text-[17px] font-bold',
      },
    },
    defaultVariants: { variant: 'quiet', size: 'normal' },
  },
)

export function Button({
  className,
  variant,
  size,
  type = 'button',
  ...props
}: ComponentProps<'button'> & VariantProps<typeof buttonVariants>) {
  return (
    <button type={type} className={cn(buttonVariants({ variant, size }), className)} {...props} />
  )
}
