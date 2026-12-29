import type { ComponentProps, KeyboardEvent, MouseEvent } from 'react'
import { enterMenu, isMenuOpen, linesOf, moveByKey } from './menu-keys'
import { cn } from '@/lib/utils'

/**
 * For the button that opens the menu with this ID. With the keyboard, its first line has the focus then. The arrows up and
 * down open it too, unless they have another work on the page.
 */
export const opensMenu = (id: string, { withArrows = true } = {}) =>
  ({
    popoverTarget: id,
    'aria-haspopup': 'menu',
    onClick: (event: MouseEvent<HTMLButtonElement>) => {
      // A mouse has pressed at least once.
      if (event.detail > 0 || isMenuOpen(id)) return
      event.preventDefault()
      enterMenu(id, event.currentTarget, 0)
    },
    onKeyDown: (event: KeyboardEvent<HTMLButtonElement>) => {
      if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
      if (!withArrows && !isMenuOpen(id)) return
      event.preventDefault()
      enterMenu(id, event.currentTarget, event.key === 'ArrowDown' ? 0 : -1)
    },
  }) as const

/**
 * What opens at a button. It lies below or above it, and over it where neither has enough room. So it is never taller than
 * the window. What does not fit then is reached by scrolling.
 */
export const MenuBox = ({ className, ...props }: ComponentProps<'div'>) => (
  <div
    popover="auto"
    // The mouse gives it the focus without a line, and the arrows go on from there.
    tabIndex={-1}
    // Only right-click.ts opens it at the mouse, and says so after this.
    onBeforeToggle={({ newState, currentTarget }) => {
      if (newState === 'open') currentTarget.removeAttribute('data-at-mouse')
    }}
    onKeyDown={(event) => {
      // As in the menus of Windows, Tab leaves it and goes on from its button.
      if (event.key === 'Tab') event.currentTarget.hidePopover()
      else moveByKey(event, linesOf(event.currentTarget))
    }}
    className={cn(
      'menu m-0 my-1 max-h-[calc(100vh-1rem)] overflow-y-auto outline-none rounded-lg border border-border bg-card p-1.5 text-foreground [app-region:no-drag] [position-area:block-end_span-inline-start] [position-try-fallbacks:flip-block,flip-inline,flip-block_flip-inline,--over-button,--over-button_flip-inline] data-at-mouse:[position-area:block-end_span-inline-end] data-at-mouse:[position-try-fallbacks:flip-block,flip-inline,flip-block_flip-inline,--over-button_flip-inline,--over-button]',
      className,
    )}
    {...props}
  />
)
