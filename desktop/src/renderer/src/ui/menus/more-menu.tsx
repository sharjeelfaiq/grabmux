import type { MenuGroupName, MenuStep } from '@shared/ui/common/menu-groups'
import type { Way } from '@shared/ui/common/way'
import {
  Children,
  createContext,
  use,
  useId,
  useState,
  type ComponentProps,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
} from 'react'
import { flushSync } from 'react-dom'
import { Button } from '@/ui/button'
import { IconButton } from '@/ui/icon'
import { Arrow } from '@/ui/line-button'
import { MENU_PART, MenuBox, opensMenu } from './menu-box'
import { linesOf } from './menu-keys'
import { Title } from '../title'

const MenuId = createContext('')
const GoDeeper = createContext<() => void>(() => undefined)

interface MoreMenuProps {
  /** For screen readers, because each entry has this button. */
  title: string
  className?: string
  /** For a menu that something else opens too, or only that. */
  id?: string
  hasButton?: boolean
  /** Facts about the entry. */
  note?: ReactNode
  /** What is behind its <StepButton>. */
  step?: MenuStep | null
  /** Each is a <MenuGroup>. */
  children: ReactNode
}

/** Everything else that can be done, behind three dots. A press outside closes it. */
export function MoreMenu(props: MoreMenuProps) {
  const { title, className, hasButton = true, note, step, children } = props
  const own = useId()
  const id = props.id ?? own
  /** To the level that is shown, after another one. */
  const [way, setWay] = useState<Way>()
  const now = way === 'deeper' ? step : null
  const name = `${now?.name ?? 'More'}: ${title}`
  /** The line that had the focus goes, so the first one of the step gets it, or the one that led there. */
  const go = (way: Way) => {
    flushSync(() => setWay(way))
    const line = way === 'deeper' ? '[role=menuitem]' : '[data-step]'
    document.getElementById(id)?.querySelector<HTMLElement>(line)?.focus()
  }
  const press = (event: KeyboardEvent<HTMLDivElement>) => {
    const { key, altKey, ctrlKey, shiftKey } = event
    if (altKey || ctrlKey || shiftKey) return
    const isAtStep = (event.target as HTMLElement).matches('[data-step]')
    if (now ? key === 'Escape' || key === 'ArrowLeft' : key === 'ArrowRight' && isAtStep) {
      // Otherwise Escape would close all of it.
      event.preventDefault()
      go(now ? 'back' : 'deeper')
    }
  }
  return (
    <MenuId value={id}>
      {hasButton && (
        <IconButton
          name="more"
          label={`More: ${title}`}
          tip="More"
          className={className}
          {...opensMenu(id)}
        />
      )}
      <MenuBox
        id={id}
        className="w-64"
        onBeforeToggle={({ newState }) => {
          // At once, because the keyboard goes to its first line as soon as it is open.
          if (newState === 'open' && way) flushSync(() => setWay(undefined))
        }}
        onKeyDown={press}
      >
        <div key={now?.name} data-level={way}>
          <div className="px-3 pt-2 pb-2.5 wrap-anywhere">
            {now ? (
              <>
                <div className="-ml-2 flex items-center gap-1">
                  <IconButton name="back" label="Back" data-back onClick={() => go('back')} />
                  <p className="font-semibold">{now.name}</p>
                </div>
                <Title className="line-clamp-2 text-sm text-muted-foreground">{title}</Title>
              </>
            ) : (
              <Title className="line-clamp-2 leading-snug font-semibold">{title}</Title>
            )}
            {!now && note && (
              <div id={`${id}-note`} className="mt-1 space-y-0.5 text-sm text-muted-foreground">
                {note}
              </div>
            )}
          </div>
          <GoDeeper value={() => go('deeper')}>
            <div
              role="menu"
              aria-label={name}
              aria-describedby={!now && note ? `${id}-note` : undefined}
              className="space-y-1"
            >
              {now ? (
                <MenuGroup name={now.group}>
                  {now.lines.map(({ name, run }) => (
                    <MenuButton key={name} aria-label={`${name}: ${title}`} onClick={run}>
                      {name}
                    </MenuButton>
                  ))}
                </MenuGroup>
              ) : (
                children
              )}
            </div>
          </GoDeeper>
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

/** Leads to the step of its menu, which the sign at its end says to the eye. */
export const StepButton = ({ name, label }: { name: string; label: string }) => (
  <Button
    variant="line"
    role="menuitem"
    aria-haspopup="menu"
    aria-label={label}
    data-step
    className="flex items-center justify-between"
    onClick={use(GoDeeper)}
  >
    {name}
    <Arrow to="next" />
  </Button>
)

interface StayingButtonProps extends Omit<ComponentProps<typeof Button>, 'onClick'> {
  run: () => Promise<void>
}

/** Can be pressed several times. Its row may move meanwhile, which closes the menu for a moment. */
export function StayingButton({ run, ...props }: StayingButtonProps) {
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
  return <Button variant="line" role="menuitem" onClick={(event) => void press(event)} {...props} />
}
