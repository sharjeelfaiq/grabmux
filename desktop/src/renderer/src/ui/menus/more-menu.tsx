import type { MenuGroupName } from '@shared/ui/common/menu-groups'
import {
  Children,
  createContext,
  use,
  useId,
  type ComponentProps,
  type MouseEvent,
  type ReactNode,
} from 'react'
import { Button } from '@/ui/button'
import { IconButton } from '@/ui/icon'
import { MENU_PART, MenuBox, opensMenu } from './menu-box'
import { linesOf } from './menu-keys'
import { Title } from '../title'

const MenuId = createContext('')

interface MoreMenuProps {
  /** For screen readers, because each entry has this button. */
  title: string
  className?: string
  /** For a menu that something else opens too, or only that. */
  id?: string
  hasButton?: boolean
  /** Facts about the entry. */
  note?: ReactNode
  /** Each is a <MenuGroup>. */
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
      <MenuBox id={id} className="w-64">
        <div className="px-3 pt-2 pb-2.5 wrap-anywhere">
          <Title className="line-clamp-2 leading-snug font-semibold">{title}</Title>
          {note && (
            <div id={`${id}-note`} className="mt-1 space-y-0.5 text-sm text-muted-foreground">
              {note}
            </div>
          )}
        </div>
        <div
          role="menu"
          aria-label={name}
          aria-describedby={note ? `${id}-note` : undefined}
          className="space-y-1"
        >
          {children}
        </div>
      </MenuBox>
    </MenuId>
  )
}

interface MenuGroupProps {
  name: MenuGroupName
  children: ReactNode
}

/** Lines that do something alike. Without any, there is no group. */
export const MenuGroup = ({ name, children }: MenuGroupProps) =>
  Children.toArray(children).length > 0 && (
    <div role="group" aria-label={name} className={MENU_PART}>
      {children}
    </div>
  )

interface MenuButtonProps extends ComponentProps<typeof Button> {
  /** It deletes something. */
  isDeleting?: boolean
}

/** Does something and closes the menu. */
export function MenuButton({ onClick, isDeleting, ...props }: MenuButtonProps) {
  const id = use(MenuId)
  return (
    <Button
      variant="line"
      role="menuitem"
      className={isDeleting ? 'text-destructive' : undefined}
      onClick={(event) => {
        // First, because the entry may be gone after its work. The button of the menu gets the focus back.
        document.getElementById(id)?.hidePopover()
        onClick?.(event)
      }}
      {...props}
    />
  )
}

interface StayingButtonProps extends Omit<ComponentProps<typeof Button>, 'onClick'> {
  run: () => Promise<void>
}

/** Can be pressed several times. Its row may move meanwhile, which closes the menu for a moment. */
export function StayingButton({ run, ...props }: StayingButtonProps) {
  const id = use(MenuId)
  const press = async ({ currentTarget: button }: MouseEvent<HTMLButtonElement>) => {
    // Only the user closes it with an event. The browser says nothing when its row moves.
    let isClosed = false
    const close = () => (isClosed = true)
    const open = document.getElementById(id)
    open?.addEventListener('beforetoggle', close)
    await run()
    requestAnimationFrame(() => {
      open?.removeEventListener('beforetoggle', close)
      if (isClosed) return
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
  return <Button variant="line" role="menuitem" onClick={(event) => void press(event)} {...props} />
}
