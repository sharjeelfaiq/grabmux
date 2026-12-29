import {
  createContext,
  use,
  useId,
  type ComponentProps,
  type MouseEvent,
  type ReactNode,
} from 'react'
import { Button } from '@/ui/button'
import { IconButton } from '@/ui/icon'
import { MenuBox, opensMenu } from './menu-box'
import { linesOf } from './menu-keys'
import { cn } from '@/lib/utils'

const MenuId = createContext('')

interface MoreMenuProps {
  /** For screen readers, because each entry has this button. */
  title: string
  className?: string
  /** For a menu that something else opens too, or only that. */
  id?: string
  hasButton?: boolean
  /** Facts about the entry, below what can be done with it. */
  note?: ReactNode
  children: ReactNode
}

/** Everything else that can be done, behind three dots. A press outside closes it. */
export function MoreMenu(props: MoreMenuProps) {
  const { title, className, hasButton = true, note, children } = props
  const own = useId()
  const id = props.id ?? own
  const name = `More: ${title}`
  return (
    <MenuId value={id}>
      {hasButton && (
        <IconButton name="more" label={name} tip="More" className={className} {...opensMenu(id)} />
      )}
      <MenuBox id={id} className="w-64 [&_button]:px-2">
        <div role="menu" aria-label={name} aria-describedby={note ? `${id}-note` : undefined}>
          {children}
        </div>
        {note && (
          <div
            id={`${id}-note`}
            className="mt-1 space-y-0.5 border-t border-border px-2 pt-2 pb-1 text-sm text-muted-foreground wrap-anywhere"
          >
            {note}
          </div>
        )}
      </MenuBox>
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
      role="menuitem"
      onClick={(event) => {
        // First, because the entry may be gone after its work. The button of the menu gets the focus back.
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
      const source = document.querySelector<HTMLElement>(`[popovertarget="${id}"]`)
      if (!menu || !source) return
      if (!menu.matches(':popover-open')) {
        // Whoever closes the menu later is at its button again.
        source.focus()
        menu.showPopover({ source })
      }
      const next = button.disabled ? linesOf(menu)[0] : button
      next?.focus()
    })
  }
  return (
    <Button
      variant="link"
      role="menuitem"
      onClick={(event) => void press(event)}
      className={cn(ENTRY, className)}
      {...props}
    />
  )
}
