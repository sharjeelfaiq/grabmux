import { cva, type VariantProps } from 'class-variance-authority'
import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

// From shadcn/ui, with the colours and sizes of the Grabmux design.
const buttonVariants = cva(
  'min-h-10 shrink-0 rounded-md border px-4 py-2 whitespace-nowrap disabled:border-border disabled:bg-background disabled:text-muted-foreground',
  {
    variants: {
      variant: {
        default:
          'border-primary bg-primary font-semibold text-primary-foreground hover:bg-primary-hover',
        outline: 'border-input bg-card hover:border-foreground hover:bg-background',
        // For what is seldom needed, so that it does not compete with the other buttons.
        link: 'border-transparent px-2 underline hover:text-muted-foreground',
      },
    },
    defaultVariants: { variant: 'outline' },
  },
)

export function Button({
  className,
  variant,
  type = 'button',
  ...props
}: ComponentProps<'button'> & VariantProps<typeof buttonVariants>) {
  return <button type={type} className={cn(buttonVariants({ variant }), className)} {...props} />
}
