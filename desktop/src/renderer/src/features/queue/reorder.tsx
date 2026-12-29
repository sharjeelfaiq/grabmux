import {
  canMove,
  isThere,
  keyOf,
  MOVES,
  moveRow,
  roomFor,
  targetOf,
  type Room,
  type Row,
} from '@shared/ui/queue/order'
import {
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
} from 'react'
import { create } from 'zustand'
import { Icon } from '@/ui/icon'
import { StayingButton } from '@/ui/menus/more-menu'
import { cn } from '@/lib/utils'

/** What a screen reader says after something was moved. */
export const useMoved = create(() => ({ place: '' }))
async function move(row: Row, to: Parameters<typeof moveRow>[1]): Promise<void> {
  // The same words twice are heard only once.
  useMoved.setState({ place: '' })
  useMoved.setState({ place: await moveRow(row, to) })
}

/** So far the mouse has to go before it is no press any more. */
const FAR = 5
/** So close to an edge of the page, it scrolls by itself. */
const EDGE = 60
/** The most that it scrolls in one frame. */
const FASTEST = 14
/** What a press belongs to, and not the row. */
const CONTROLS = 'button, a, input, select, [popover]'

/**
 * Of a row in the list. The pointer says which ones can be dragged. A held one is lifted: it is 8 larger all around,
 * and has the colour for what is chosen. In a contrast theme it has a line.
 */
export const MOVABLE =
  'data-held:cursor-grab data-held:select-none data-[held=true]:rounded-sm data-[held=true]:bg-chosen data-[held=true]:shadow-[0_0_0_8px_var(--color-chosen),0_6px_20px_6px_rgb(0_0_0/.25)] data-[held=true]:outline-2 data-[held=true]:outline-offset-6 data-[held=true]:outline-transparent'

/** Shows that a row can be dragged, while the mouse or the keyboard is on it. Its menu does the same. */
export const DragSign = ({ row }: { row: Row }) => (
  <Icon
    name="drag"
    className={cn(
      '-mr-2 size-5 text-muted-foreground opacity-0',
      canMove(row) && 'group-hover/move:opacity-100 group-has-focus-visible/move:opacity-100',
    )}
  />
)

interface Held {
  key: string
  /** Null until the mouse has moved it to somewhere. */
  room: Room | null
  /** The rows as they were when it was let go. It lies there until the queue has the new order. */
  droppedIn: string | null
}
interface Mouse {
  list: HTMLElement
  key: string
  y: number
  startY: number
  /** From the upper edge of the row to the mouse. */
  grip: number
  isMoving: boolean
}

const linesIn = (list: HTMLElement) =>
  [...list.children].filter((row): row is HTMLElement => row instanceof HTMLElement)
/** Its place without what moves it for the eye. The list is the parent for these numbers. */
const slotsIn = (list: HTMLElement) =>
  linesIn(list).map((row) => ({
    key: row.dataset['row']!,
    top: row.offsetTop,
    height: row.offsetHeight,
  }))

/** Scrolls the page, faster the closer the mouse is to its edge. */
function scrollAtEdge(list: HTMLElement, y: number): void {
  const page = list.closest('main')
  if (!page) return
  const { top, bottom } = page.getBoundingClientRect()
  const [above, under] = [top + EDGE - y, y - (bottom - EDGE)]
  const share = Math.min(Math.max(above, under, 0) / EDGE, 1)
  if (share > 0) page.scrollTop += Math.ceil(share * FASTEST) * (above > under ? -1 : 1)
}

/** A waiting row is dragged with the mouse, and the others make room. A finger scrolls, and has the menu. */
export function useReorder<R extends Row>(all: readonly R[], count: number) {
  const rows = all.slice(0, count)
  const order = rows.map(keyOf).join()
  const mouse = useRef<Mouse | null>(null)
  const [last, setHeld] = useState<Held | null>(null)
  const isDone = last !== null && last.droppedIn !== null && last.droppedIn !== order
  if (isDone) setHeld(null)
  const held = isDone ? null : last

  const putBack = () => {
    mouse.current = null
    setHeld(null)
  }
  const follow = useEffectEvent(() => {
    const now = mouse.current
    if (!now) return
    if (!now.isMoving) {
      if (Math.abs(now.y - now.startY) < FAR) return
      now.isMoving = true
    }
    scrollAtEdge(now.list, now.y)
    const slots = slotsIn(now.list)
    const slot = slots.find(({ key }) => key === now.key)
    if (!slot) return
    const by = now.y - now.grip - now.list.getBoundingClientRect().top - slot.top
    const room = roomFor(slots, rows, now.key, by)
    now.list.style.setProperty('--held', `${room.by}px`)
    const isSame =
      held?.room?.at === room.at &&
      [...room.shifts].join() === [...(held.room?.shifts ?? [])].join()
    if (!isSame) setHeld({ key: now.key, room, droppedIn: null })
  })
  const putDown = useEffectEvent(async () => {
    const row = rows.find((row) => keyOf(row) === mouse.current?.key)
    mouse.current = null
    const to = row && held?.room && targetOf(all, held.key, held.room.at)
    if (!row || !held || !to) return setHeld(null)
    const dropped = { ...held, droppedIn: order }
    setHeld(dropped)
    await move(row, to)
    // When nothing has changed, it goes back.
    setHeld((now) => (now === dropped ? null : now))
  })

  // From the press on, because the mouse leaves the row and even the window.
  const [isPressed, setIsPressed] = useState(false)
  useEffect(() => {
    if (!isPressed) return
    const ending = new AbortController()
    const { signal } = ending
    const end = (isWanted: boolean) => {
      setIsPressed(false)
      if (isWanted) void putDown()
      else putBack()
    }
    addEventListener(
      'pointermove',
      ({ clientY }) => void (mouse.current && (mouse.current.y = clientY)),
      { signal },
    )
    addEventListener('pointerup', () => end(true), { signal })
    addEventListener('pointercancel', () => end(false), { signal })
    addEventListener('blur', () => end(false), { signal })
    const press = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || !mouse.current?.isMoving) return
      event.preventDefault()
      event.stopPropagation()
      end(false)
    }
    addEventListener('keydown', press, { signal, capture: true })
    let frame = requestAnimationFrame(function look() {
      follow()
      frame = requestAnimationFrame(look)
    })
    return () => {
      ending.abort()
      cancelAnimationFrame(frame)
    }
  }, [isPressed])

  // It has started meanwhile, or was removed.
  const isGone = held !== null && !rows.some((row) => keyOf(row) === held.key && canMove(row))
  if (isGone && !held.droppedIn) {
    setHeld(null)
    setIsPressed(false)
  }

  const look = (key: string): CSSProperties | undefined => {
    if (!held) return undefined
    if (key === held.key) return { translate: '0 var(--held)', zIndex: 1 }
    return {
      translate: `0 ${held.room?.shifts.get(key) ?? 0}px`,
      transition: 'translate var(--motion-long) var(--ease-moves)',
    }
  }
  return {
    rows,
    list: {
      // While it is held, a row that comes or goes does not glide, because the others have places of their own.
      order: held ? 'held' : order,
      onPointerDown: (event: PointerEvent<HTMLElement>) => {
        const { currentTarget: list, button, pointerType, clientY: y, pointerId } = event
        const target = event.target as HTMLElement
        const line = target.closest<HTMLElement>('[data-row]')
        // A list inside a row looks after its own rows.
        if (line?.parentElement !== list || target.closest(CONTROLS)) return
        const row = rows.find((row) => keyOf(row) === line.dataset['row'])
        if (!row || !canMove(row) || button !== 0 || pointerType === 'touch' || held) return
        // Otherwise the mouse would choose words or take the picture along.
        event.preventDefault()
        const grip = y - line.getBoundingClientRect().top
        list.setPointerCapture(pointerId)
        mouse.current = { list, key: keyOf(row), y, startY: y, grip, isMoving: false }
        setIsPressed(true)
      },
    },
    /** What each row needs. */
    place: (row: R) => ({
      'data-row': keyOf(row),
      style: look(keyOf(row)),
      ...(canMove(row) && { 'data-held': held?.key === keyOf(row) }),
    }),
  }
}
export type RowPlace = ReturnType<ReturnType<typeof useReorder>['place']>

/** Moves a waiting video or a whole list without dragging. */
export const MoveButtons = ({ row, title }: { row: Row; title: string }) =>
  MOVES.map(({ to, name }) => (
    <StayingButton
      key={to}
      aria-label={`${name}: ${title}`}
      disabled={isThere(row, to)}
      run={() => move(row, to)}
    >
      {name}
    </StayingButton>
  ))
