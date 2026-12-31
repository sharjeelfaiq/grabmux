import { cva, type VariantProps } from 'class-variance-authority'
import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

// From shadcn/ui, with the colours and sizes of the Grabmux design.
const buttonVariants = cva(
  'target relative shrink-0 py-1.5 font-semibold whitespace-nowrap active:rounded-md disabled:text-foreground/38',
  {
    variants: {
      variant: {
        default: 'bg-primary text-primary-foreground hover:bg-primary-hover',
        quiet: 'bg-muted hover:bg-muted-hover',
        // Beside a video or a sentence, where a grey box would be too loud.
        plain: 'hover:bg-muted',
        /** Leads to a page or to the browser. What changes something here is never underlined. */
        link: 'px-0 font-normal underline underline-offset-3 hover:text-muted-foreground',
        /** One line of a menu. The ring of the keyboard is inside, because the group cuts off what lies around it. */
        line: 'block w-full text-left hover:bg-muted focus-visible:shadow-none focus-visible:-outline-offset-2 active:rounded-xs',
      },
      size: {
        normal: 'min-h-10 rounded-[20px] px-4',
        /** In menus and boxes. */
        small: 'min-h-9 rounded-[18px] px-3',
        /** The one step that a panel is for. */
        large: 'min-h-12 flex-1 rounded-[24px] px-6 text-base font-bold',
      },
    },
    compoundVariants: [
      { variant: ['default', 'quiet'], className: 'disabled:bg-foreground/10' },
      { variant: 'plain', className: 'px-3 disabled:bg-transparent' },
      { variant: 'line', className: 'rounded-xs' },
    ],
    defaultVariants: { variant: 'quiet', size: 'normal' },
  },
)

export function Button({
  className,
  variant,
  size = variant === 'line' ? 'small' : 'normal',
  type = 'button',
  ...props
}: ComponentProps<'button'> & VariantProps<typeof buttonVariants>) {
  return (
    <button type={type} className={cn(buttonVariants({ variant, size }), className)} {...props} />
  )
}
