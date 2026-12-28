import {
  createContext,
  use,
  useId,
  type ComponentProps,
  type MouseEvent,
  type ReactNode,
} from 'react'
import { Button } from './button'
import { IconButton } from './icon'
import { cn } from '@/lib/utils'

const MenuId = createContext('')

interface MoreMenuProps {
  /** For screen readers, because each entry has this button. */
  title: string
  className?: string
  children: ReactNode
}

/** Everything else that can be done, behind three dots. A press outside closes it. */
export function MoreMenu({ title, className, children }: MoreMenuProps) {
  const id = useId()
  return (
    <MenuId value={id}>
      <IconButton
        name="more"
        label={`More: ${title}`}
        tip="More"
        popoverTarget={id}
        className={className}
      />
      <div
        id={id}
        popover="auto"
        className="menu m-0 mt-1 w-64 [app-region:no-drag] rounded-lg border border-border bg-card p-1.5 text-foreground [&_button]:px-2 [position-area:block-end_span-inline-start] [position-try-fallbacks:flip-block,flip-inline,flip-block_flip-inline]"
      >
        {children}
      </div>
    </MenuId>
  )
}

const ENTRY =
  'block w-full text-left font-semibold no-underline hover:bg-muted hover:text-foreground'

/** Does something and closes the menu. */
export function MenuButton({ className, onClick, ...props }: ComponentProps<typeof Button>) {
  const id = use(MenuId)
  return (
    <Button
      variant="link"
      popoverTarget={id}
      popoverTargetAction="hide"
      onClick={(event) => {
        // An entry that is gone after its work could not close the menu any more.
        document.getElementById(id)?.hidePopover()
        onClick?.(event)
      }}
      className={cn(ENTRY, className)}
      {...props}
    />
  )
}

interface StayingButtonProps extends Omit<ComponentProps<typeof Button>, 'onClick'> {
  run: () => Promise<void>
}

/** Can be pressed several times. Its row may move meanwhile, which closes the menu for a moment. */
export function StayingButton({ className, run, ...props }: StayingButtonProps) {
  const id = use(MenuId)
  const press = async ({ currentTarget: button }: MouseEvent<HTMLButtonElement>) => {
    await run()
    requestAnimationFrame(() => {
      const menu = document.getElementById(id)
      if (!menu?.matches(':popover-open')) menu?.showPopover()
      const next = button.disabled ? menu?.querySelector<HTMLElement>('button:enabled') : button
      next?.focus()
    })
  }
  return (
    <Button
      variant="link"
      onClick={(event) => void press(event)}
      className={cn(ENTRY, className)}
      {...props}
    />
  )
}

/** Facts about the entry, below what can be done with it. */
export const MenuNote = ({ children }: { children: ReactNode }) => (
  <div className="mt-1 space-y-0.5 border-t border-border px-2 pt-2 pb-1 text-sm text-muted-foreground wrap-anywhere">
    {children}
  </div>
)
