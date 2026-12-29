import { Button } from '@/ui/button'
import { removalText, useUndoStore } from '@shared/ui/common/undo-store'

/** Says what was removed, and brings it back. It stays until it is used, closed or left behind. */
export function UndoBar() {
  const { removal, undo, close } = useUndoStore()
  return (
    <div aria-live="polite" className="shrink-0">
      {removal && (
        <div className="unfolds flex items-center gap-4 border-t border-border px-4 py-2.5 md:px-7">
          <p className="line-clamp-2 min-w-0 flex-1 wrap-anywhere">{removalText(removal)}</p>
          <div className="flex shrink-0 gap-2">
            <Button size="small" onClick={() => void undo()}>
              Undo
            </Button>
            <Button size="small" onClick={close}>
              Close
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
