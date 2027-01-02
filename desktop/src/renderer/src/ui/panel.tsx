import { useLayoutEffect, useRef, type MouseEvent, type ReactNode } from 'react'
import { IconButton } from './icon'
import { goOn, openerNow } from '@/lib/go-on'
import { leave, takeOver } from '@/lib/leaving'
import { Title } from './title'

interface PanelProps {
  title: string
  /** Names it for screen readers, where the title is that of a video. */
  label?: string
  /** A line below the title. */
  note?: ReactNode
  /** In place of both, which stays in view like them. */
  head?: ReactNode
  /** Escape leaves only this step, if there is one. */
  onBack?: () => void
  onClose: () => void
  /** What is chosen in this step counts at once, so nothing but the way back is offered. */
  isOnlyBack?: boolean
  /** How many steps lie before this one. */
  depth?: number
  children: ReactNode
  /** Stays in view while the rest scrolls. */
  footer?: ReactNode
}

/** What had the focus before the first of the panels that replace each other. */
let opener: Element | null = null
/** Something was typed in one of them, which a press beside the panel must not throw away. */
let wasTyped = false

const TYPED = 'textarea, input:not([type=checkbox], [type=radio], [type=range])'

/** On the darkened page. What lies in the panel is another target, and its edge has the same one. */
function isBeside({ target, currentTarget, clientX, clientY }: MouseEvent<HTMLElement>): boolean {
  const { left, right, top, bottom } = currentTarget.getBoundingClientRect()
  const isInside = clientX >= left && clientX <= right && clientY >= top && clientY <= bottom
  return target === currentTarget && !isInside
}

/** Lies at the right edge of the window above the page, so that nobody loses their place. */
export function Panel(props: PanelProps) {
  const { title, label = title, note, head, onBack, onClose, isOnlyBack, depth = 0 } = props
  const { children, footer } = props
  const dialog = useRef<HTMLDialogElement>(null)
  const beganBeside = useRef(false)
  useLayoutEffect(() => {
    const panel = dialog.current!
    const appears = takeOver(depth)
    if (appears === 'opens') {
      opener = openerNow()
      wasTyped = false
    }
    panel.dataset['appears'] = appears
    // The panel itself gets the focus, so that no key presses a button by mistake.
    panel.showModal()
    panel.focus()
    return () => {
      leave(panel, 'panel', depth)
      requestAnimationFrame(() => goOn(opener))
    }
  }, [depth])
  return (
    <dialog
      ref={dialog}
      aria-label={label}
      tabIndex={-1}
      // React also tells it when a question inside the panel was closed.
      onClose={({ target, currentTarget }) => target === currentTarget && onClose()}
      onCancel={(event) => {
        if (!onBack || event.target !== event.currentTarget) return
        event.preventDefault()
        onBack()
      }}
      onInput={({ target }) => {
        if (target instanceof HTMLElement && target.matches(TYPED)) wasTyped = true
      }}
      onSubmit={() => void (wasTyped = false)}
      // Words that are marked with the mouse can end beside the panel.
      onMouseDown={(event) => void (beganBeside.current = isBeside(event))}
      onClick={(event) => beganBeside.current && isBeside(event) && !wasTyped && onClose()}
      // The buttons of Windows stay free above it.
      className="panel mt-12 mr-0 mb-0 ml-auto flex h-[calc(100%-48px)] max-h-none w-110 max-w-[calc(100%-32px)] flex-col overflow-hidden rounded-l-xl bg-ground p-0 text-foreground [app-region:no-drag] backdrop:bg-backdrop low:overflow-auto slim:ml-0 slim:mt-(--below-buttons) slim:h-[calc(100%-var(--below-buttons))] slim:w-full slim:max-w-none slim:rounded-tr-xl slim:rounded-bl-none"
    >
      <div className="shrink-0 px-5 pt-4 pb-3 slim:px-4">
        {head ?? (
          <>
            <PanelTitle
              title={title}
              {...(onBack && { onBack })}
              {...(!isOnlyBack && { onClose })}
            />
            {note && <div className="mt-1 text-sm text-muted-foreground">{note}</div>}
          </>
        )}
      </div>
      {/* The strip for scrolling has its room also where nothing scrolls, so that nothing moves aside for it. */}
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-auto pt-1 pr-2.5 pb-5 pl-5 [scrollbar-gutter:stable] low:flex-none low:overflow-visible low:pr-5 slim:pr-1.5 slim:pl-4 slim:low:pr-4">
        {children}
      </div>
      {footer && (
        <footer className="flex shrink-0 flex-col gap-2 border-t border-border px-5 pt-3.5 pb-3 slim:px-4">
          {footer}
        </footer>
      )}
    </dialog>
  )
}

interface PanelTitleProps {
  title: string
  /** Leaves only this step. */
  onBack?: () => void
  onClose?: () => void
}

/** The heading of a panel, between the buttons that leave it. */
const PanelTitle = ({ title, onBack, onClose }: PanelTitleProps) => (
  <div className="-mr-2 flex items-start gap-2">
    {onBack && <IconButton name="back" label="Back" className="-ml-2" onClick={onBack} />}
    <Title
      as="h2"
      className="line-clamp-3 min-w-0 flex-1 pt-2 text-xl leading-tight font-bold text-balance wrap-anywhere"
    >
      {title}
    </Title>
    {onClose && <IconButton name="close" label="Close" onClick={onClose} />}
  </div>
)
