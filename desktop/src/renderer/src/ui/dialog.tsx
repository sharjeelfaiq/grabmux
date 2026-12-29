import { useId, useLayoutEffect, useRef, type ReactNode } from 'react'
import { leave } from '@/lib/leaving'

interface DialogProps {
  title: string
  onClose: () => void
  children: ReactNode
}

/** The browser's own dialog keeps the focus inside and closes with Escape. */
export function Dialog({ title, onClose, children }: DialogProps) {
  const dialog = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  useLayoutEffect(() => {
    const question = dialog.current!
    question.showModal()
    return () => leave(question, 'question')
  }, [])
  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      onClose={onClose}
      className="question m-auto w-142 max-w-[calc(100%-40px)] rounded-xl border border-border bg-card p-6 slim:p-4 text-foreground [app-region:no-drag] backdrop:bg-backdrop"
    >
      <h2 id={titleId} className="text-xl leading-tight font-bold wrap-anywhere">
        {title}
      </h2>
      {children}
    </dialog>
  )
}
