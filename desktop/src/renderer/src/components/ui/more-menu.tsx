import { createContext, use, useId, type ComponentProps, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

const MenuId = createContext('')

interface MoreMenuProps {
  /** For screen readers, because each entry has this button. */
  title: string
  className?: string
  children: ReactNode
}

/** What is seldom needed, beside the button that opens it. A press outside closes it. */
export function MoreMenu({ title, className, children }: MoreMenuProps) {
  const id = useId()
  return (
    <MenuId value={id}>
      <Button aria-label={`More: ${title}`} popoverTarget={id} className={className}>
        More
      </Button>
      <div
        id={id}
        popover="auto"
        className="menu m-0 mt-1 w-64 rounded-lg border border-border bg-card p-1.5 text-foreground [&_button]:px-2 [position-area:block-end_span-inline-start] [position-try-fallbacks:flip-block,flip-inline,flip-block_flip-inline]"
      >
        {children}
      </div>
    </MenuId>
  )
}

const ENTRY =
  'block w-full text-left font-semibold no-underline hover:bg-muted hover:text-foreground'

/** Does something and closes the menu. */
export function MenuButton({ className, ...props }: ComponentProps<typeof Button>) {
  return (
    <Button
      variant="link"
      popoverTarget={use(MenuId)}
      popoverTargetAction="hide"
      className={cn(ENTRY, className)}
      {...props}
    />
  )
}
