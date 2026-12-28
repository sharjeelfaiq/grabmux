import { Button } from '@/components/ui/button'
import { removalText, useUndoStore } from '@shared/ui/common/undo-store'

/** Says for some seconds what was removed, and brings it back. */
export function UndoBar() {
  const { removal, undo, hold, release } = useUndoStore()
  return (
    <div aria-live="polite" className="shrink-0">
      {removal && (
        <div
          className="unfolds flex items-center gap-4 border-t border-border px-4 py-2.5 md:px-7"
          onFocus={hold}
          onBlur={release}
          onMouseEnter={hold}
          onMouseLeave={release}
        >
          <p className="line-clamp-2 min-w-0 flex-1 wrap-anywhere">{removalText(removal)}</p>
          <Button onClick={() => void undo()}>Undo</Button>
        </div>
      )}
    </div>
  )
}
