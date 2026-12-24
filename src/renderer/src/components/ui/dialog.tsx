import { useEffect, useId, useRef, type ReactNode } from 'react'

interface DialogProps {
  title: string
  onClose: () => void
  children: ReactNode
}

/** The browser's own dialog keeps the focus inside and closes with Escape. */
export function Dialog({ title, onClose, children }: DialogProps) {
  const dialog = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  useEffect(() => dialog.current?.showModal(), [])
  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      onClose={onClose}
      className="m-auto w-142 max-w-[calc(100%-40px)] rounded-md border border-input bg-card p-6 text-foreground [app-region:no-drag] backdrop:bg-backdrop"
    >
      <h2 id={titleId} className="font-display text-xl font-semibold">
        {title}
      </h2>
      {children}
    </dialog>
  )
}
