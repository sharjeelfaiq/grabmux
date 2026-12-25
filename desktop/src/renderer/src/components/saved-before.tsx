import { useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { NOTICE } from '@/lib/notice'
import { cn } from '@/lib/utils'
import { useHistoryStore } from '@shared/ui/history-store'
import { useSavedBefore } from '@shared/ui/saved-before'

/** Says that this video was saved before. It can be saved again all the same. */
export function SavedBefore() {
  const { videoId, saved, text, inQueue } = useSavedBefore()
  const { problem, load, open } = useHistoryStore()
  // The file may have been moved since the list was read.
  useEffect(() => void load(), [load, videoId])
  return (
    <>
      {inQueue && (
        <p aria-live="polite" className={cn(NOTICE, 'mt-0')}>
          {inQueue}
        </p>
      )}
      {saved && (
        <section aria-label="Saved before" className={cn(NOTICE, 'mt-0')}>
          <div className="min-w-0 flex-1 basis-60">
            <p aria-live="polite">{text}</p>
            {problem && (
              <p role="alert" className="text-destructive">
                {problem}
              </p>
            )}
          </div>
          {!saved.isMissing && (
            <div className="flex flex-wrap items-center">
              <Button className="mr-2" onClick={() => void open({ id: saved.id, action: 'open' })}>
                Open file
              </Button>
              <Button variant="link" onClick={() => void open({ id: saved.id, action: 'show' })}>
                Show in folder
              </Button>
            </div>
          )}
        </section>
      )}
    </>
  )
}
