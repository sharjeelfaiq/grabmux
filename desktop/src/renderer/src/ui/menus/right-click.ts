import { enterMenu } from './menu-keys'

/** For what opens a menu with a right click: the one inside it, or the one with this ID. */
export const hasMenu = (id = '') => ({ 'data-menu': id })

const FIELDS =
  'textarea, select, input:not([type=checkbox], [type=radio], [type=range], [type=button])'

/** Fields and marked words have the menu of Windows, see main/window/text-menu.ts. */
function isText({ target, clientX: x, clientY: y }: MouseEvent): boolean {
  if ((target as Element).closest(FIELDS)) return true
  const marked = getSelection()
  if (!marked || marked.isCollapsed) return false
  return [...marked.getRangeAt(0).getClientRects()].some(
    ({ left, right, top, bottom }) => x >= left && x <= right && y >= top && y <= bottom,
  )
}

/** The menu lies at it, as it otherwise does at its button. */
function pointAt({ clientX, clientY }: MouseEvent): HTMLElement {
  const id = 'mouse-point'
  const point = document.getElementById(id) ?? document.createElement('span')
  point.id = id
  Object.assign(point.style, { position: 'fixed', left: `${clientX}px`, top: `${clientY}px` })
  if (!point.isConnected) document.body.append(point)
  return point
}

function open(event: MouseEvent): void {
  const target = event.target as Element
  // Inside a menu that is open there is no other one.
  if (event.defaultPrevented || target.closest('[popover]')) return
  // Chromium closes them only after the left button.
  for (const menu of document.querySelectorAll<HTMLElement>('.menu:popover-open')) {
    menu.hidePopover()
  }
  if (isText(event)) return
  const row = target.closest<HTMLElement>('[data-menu]')
  const menu =
    row &&
    (document.getElementById(row.dataset['menu']!) ?? row.querySelector<HTMLElement>('[popover]'))
  if (!menu) return
  event.preventDefault()
  // Shift with F10, and the key for menus, say that they are no mouse.
  if (event.button !== 2) {
    const button = document.querySelector<HTMLElement>(`[popovertarget="${menu.id}"]`)
    enterMenu(menu.id, button ?? (target as HTMLElement), 0)
    return
  }
  menu.showPopover({ source: pointAt(event) })
  menu.toggleAttribute('data-at-mouse', true)
  // The arrows go on from here.
  menu.focus()
}

/** A right click opens the menu of what is under the mouse, and a key that of what has the focus. */
export function followRightClicks(): () => void {
  document.addEventListener('contextmenu', open)
  return () => document.removeEventListener('contextmenu', open)
}
