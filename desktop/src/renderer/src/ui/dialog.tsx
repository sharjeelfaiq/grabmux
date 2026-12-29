import { useId, useLayoutEffect, useRef, type ReactNode } from 'react'
import { goOn } from '@/lib/go-on'
import { leave } from '@/lib/leaving'
import { Button } from './button'

interface DialogProps {
  title: string
  onClose: () => void
  /** What Enter does in a field. The first button is then the one that submits. */
  onSubmit?: () => void
  /** The yellow one first. It has the focus, unless there is something to type. */
  buttons: ReactNode
  children: ReactNode
}

const FIELD = 'input:not([type=checkbox], [type=radio])'

/** A question in the middle. The browser's own dialog keeps the focus inside and closes with Escape. */
export function Dialog({ title, onClose, onSubmit, buttons, children }: DialogProps) {
  const dialog = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  useLayoutEffect(() => {
    const question = dialog.current!
    const opener = document.activeElement
    question.showModal()
    const first =
      question.querySelector<HTMLElement>(FIELD) ?? question.querySelector('footer button')
    // The beginning of a long question stays in view.
    ;(first as HTMLElement).focus({ preventScroll: true })
    return () => {
      leave(question, 'question')
      requestAnimationFrame(() => goOn(opener))
    }
  }, [])
  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      onClose={onClose}
      className="question m-auto flex max-h-[calc(100%-40px)] w-142 max-w-[calc(100%-40px)] flex-col overflow-hidden rounded-xl bg-ground p-0 text-foreground [app-region:no-drag] backdrop:bg-backdrop low:overflow-auto"
    >
      <form
        className="flex min-h-0 flex-col low:shrink-0"
        onSubmit={(event) => {
          event.preventDefault()
          onSubmit?.()
        }}
      >
        <h2
          id={titleId}
          className="shrink-0 px-6 pt-6 text-xl leading-tight font-bold wrap-anywhere slim:px-4 slim:pt-4"
        >
          {title}
        </h2>
        {/* Only this scrolls, so nobody has to look for the answers. */}
        <div className="min-h-0 space-y-3 overflow-auto px-6 pt-3 pb-1 wrap-anywhere low:shrink-0 low:overflow-visible slim:px-4">
          {children}
        </div>
        <footer className="flex shrink-0 flex-wrap gap-2 px-6 pt-4 pb-6 narrow:flex-col slim:px-4 slim:pb-4">
          {buttons}
        </footer>
      </form>
    </dialog>
  )
}

/** For what deletes or removes something. */
export const RemoveButton = ({
  onClick,
  children,
}: {
  onClick: () => void
  children: ReactNode
}) => (
  <Button className="text-destructive" onClick={onClick}>
    {children}
  </Button>
)

interface RemoveDialogProps {
  title: string
  children: ReactNode
  /** The safe answer. It is the easiest one. */
  keep: string
  remove: string
  onClose: () => void
  onRemove: () => void
}

/** Asks before something is gone. */
export const RemoveDialog = ({ title, children, keep, remove, ...props }: RemoveDialogProps) => (
  <Dialog
    title={title}
    onClose={props.onClose}
    buttons={
      <>
        <Button variant="default" onClick={props.onClose}>
          {keep}
        </Button>
        <RemoveButton onClick={props.onRemove}>{remove}</RemoveButton>
      </>
    }
  >
    {children}
  </Dialog>
)
