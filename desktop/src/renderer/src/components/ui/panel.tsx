import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { leave, takeOver } from '@/lib/leaving'

interface PanelProps {
  /** Names it for screen readers. The heading inside can be longer. */
  label: string
  /** Escape leaves only this step, if there is one. */
  onBack?: () => void
  onClose: () => void
  children: ReactNode
  /** Stays in view while the rest scrolls. */
  footer?: ReactNode
}

/** Lies above the right side of the page, so that nobody loses their place. */
export function Panel({ label, onBack, onClose, children, footer }: PanelProps) {
  const dialog = useRef<HTMLDialogElement>(null)
  const isDeeper = onBack !== undefined
  useLayoutEffect(() => {
    const panel = dialog.current!
    panel.dataset['appears'] = takeOver(isDeeper)
    // The panel itself gets the focus, so that no key presses a button by mistake.
    panel.showModal()
    panel.focus()
    return () => {
      leave(panel, 'panel', isDeeper)
      // Where the user goes on. The element that opened the panel may be gone by then.
      requestAnimationFrame(() => document.getElementById('link')?.focus())
    }
  }, [isDeeper])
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
      className="panel mt-9 mr-4 mb-4 ml-auto flex h-[calc(100%-52px)] max-h-none w-120 max-w-[calc(100%-32px)] flex-col overflow-hidden rounded-xl bg-card p-0 text-foreground outline-none [app-region:no-drag] backdrop:bg-backdrop"
    >
      <div className="flex min-h-0 flex-1 flex-col gap-4.5 overflow-auto p-5">{children}</div>
      {footer && (
        <footer className="flex shrink-0 flex-col gap-2.5 border-t border-border px-5 pt-3.5 pb-4.5">
          {footer}
        </footer>
      )}
    </dialog>
  )
}

/** The heading of a panel, with the button that leaves it. */
export function PanelTitle({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <h2 className="min-w-0 pt-1 text-xl leading-tight font-bold wrap-anywhere">{title}</h2>
      {children}
    </div>
  )
}
