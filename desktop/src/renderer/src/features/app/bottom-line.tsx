import { useState } from 'react'
import { Button } from '@/ui/button'
import { IconButton } from '@/ui/icon'
import { useAdded } from '@shared/ui/download-page'
import { removalText, useUndoStore } from '@shared/ui/common/undo-store'

/** Short news. They go by themselves, but never while somebody points at them. */
function useNews() {
  const added = useAdded()
  const [last, setLast] = useState(added)
  const [news, setNews] = useState(added)
  const [isHeld, setIsHeld] = useState(false)
  if (added !== last) {
    setLast(added)
    if (added || !isHeld) setNews(added)
  }
  return {
    news,
    onPointerEnter: () => setIsHeld(true),
    onPointerLeave: () => {
      setIsHeld(false)
      setNews(added)
    },
  }
}

/**
 * What has just happened, always at the same place above the end of the window. It lies over the page and never moves
 * it. What was removed can be brought back until this is used, closed or left behind.
 */
export function BottomLine() {
  const { removal, undo, close } = useUndoStore()
  const { news, ...held } = useNews()
  const text = removal ? removalText(removal) : news
  return (
    <div aria-live="polite" className="relative z-10 h-0 shrink-0">
      {text && (
        <div
          {...held}
          className="appears absolute inset-x-4 bottom-4 mx-auto flex min-h-12 w-fit max-w-160 min-w-[min(20rem,calc(100%-2rem))] items-center gap-2 rounded-lg border border-transparent bg-background py-1.5 pr-2 pl-4 text-foreground scheme-dark dark:scheme-light"
        >
          <p className="mr-2 line-clamp-2 min-w-0 flex-1 wrap-anywhere">{text}</p>
          {removal && (
            <>
              <Button size="small" variant="plain" onClick={() => void undo()}>
                Undo
              </Button>
              <IconButton name="close" label="Close" className="size-9" onClick={close} />
            </>
          )}
        </div>
      )}
    </div>
  )
}
