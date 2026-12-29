import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { IconButton } from './icon'
import { leave, takeOver } from '@/lib/leaving'

interface PanelProps {
  /** Names it for screen readers. The heading inside can be longer. */
  label: string
  /** Escape leaves only this step, if there is one. */
  onBack?: () => void
  onClose: () => void
  /** How many steps lie before this one. */
  depth?: number
  children: ReactNode
  /** Stays in view while the rest scrolls. */
  footer?: ReactNode
}

/** What had the focus before the first of the panels that replace each other. */
let opener: Element | null = null

/** Where the user goes on. The element that opened the panel may be gone by then. */
function goOn(): void {
  if (opener instanceof HTMLElement && opener !== document.body) opener.focus()
  if (document.activeElement === document.body) document.getElementById('link')?.focus()
}

/** Lies above the right side of the page, so that nobody loses their place. */
export function Panel({ label, onBack, onClose, depth = 0, children, footer }: PanelProps) {
  const dialog = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const panel = dialog.current!
    const appears = takeOver(depth)
    if (appears === 'opens') opener = document.activeElement
    panel.dataset['appears'] = appears
    // The panel itself gets the focus, so that no key presses a button by mistake.
    panel.showModal()
    panel.focus()
    return () => {
      leave(panel, 'panel', depth)
      requestAnimationFrame(goOn)
    }
  }, [depth])
  return (
    <dialog
      ref={dialog}
      aria-label={label}
      tabIndex={-1}
      onClose={onClose}
      onCancel={(event) => {
        if (!onBack) return
        event.preventDefault()
        onBack()
      }}
      // The buttons of Windows stay free above it.
      className="panel mt-12 mr-4 mb-4 ml-auto flex h-[calc(100%-64px)] max-h-none w-110 max-w-[calc(100%-32px)] flex-col overflow-hidden rounded-xl bg-card p-0 text-foreground outline-none [app-region:no-drag] backdrop:bg-backdrop low:overflow-auto slim:mx-0 slim:mt-(--below-buttons) slim:mb-0 slim:h-[calc(100%-var(--below-buttons))] slim:w-full slim:max-w-none slim:rounded-b-none"
    >
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-auto p-5 low:flex-none low:overflow-visible slim:p-4">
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
export const PanelTitle = ({ title, onBack, onClose }: PanelTitleProps) => (
  <div className="-mt-1 -mr-2 flex items-start gap-2">
    {onBack && <IconButton name="back" label="Back" className="-ml-2" onClick={onBack} />}
    <h2 className="min-w-0 flex-1 pt-2 text-xl leading-tight font-bold wrap-anywhere">{title}</h2>
    {onClose && <IconButton name="close" label="Close" onClick={onClose} />}
  </div>
)
