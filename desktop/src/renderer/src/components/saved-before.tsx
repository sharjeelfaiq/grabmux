import { useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { NOTICE } from '@/components/ui/notice'
import { useHistoryStore } from '@shared/ui/saved/history-store'
import { useSavedBefore } from '@shared/ui/saved/saved-before'

/** Says that this video was saved before. It can be saved again all the same. */
export function SavedBefore() {
  const { videoId, saved, text, inQueue } = useSavedBefore()
  const { problem, load, open } = useHistoryStore()
  // The file may have been moved since the list was read.
  useEffect(() => void load(), [load, videoId])
  return (
    <>
      {inQueue && (
        <p aria-live="polite" className={NOTICE}>
          {inQueue}
        </p>
      )}
      {saved && (
        <section aria-label="Saved before" className={NOTICE}>
          <div className="min-w-0 flex-1 basis-52">
            <p aria-live="polite">{text}</p>
            {saved.bytes !== null && (
              <p className="truncate text-sm text-muted-foreground" title={saved.file}>
                {saved.file}
              </p>
            )}
            {problem && (
              <p role="alert" className="text-destructive">
                {problem}
              </p>
            )}
          </div>
          {saved.bytes !== null && (
            <div className="flex flex-wrap gap-2">
              <Button onClick={() => void open(saved, 'open')}>Open file</Button>
              <Button onClick={() => void open(saved, 'show')}>Show in folder</Button>
            </div>
          )}
        </section>
      )}
    </>
  )
}
