import { useEffect } from 'react'
import { Button } from '@/ui/button'
import { Alert, Notice } from '@/ui/notice'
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
        <Notice label="In the queue">
          <p aria-live="polite">{inQueue}</p>
        </Notice>
      )}
      {saved && (
        <Notice
          label="Saved before"
          buttons={
            saved.bytes !== null && (
              <>
                <Button onClick={() => void open(saved, 'open')}>Open file</Button>
                <Button onClick={() => void open(saved, 'show')}>Show in folder</Button>
              </>
            )
          }
        >
          <p aria-live="polite">{text}</p>
          {saved.bytes !== null && (
            <p className="truncate text-sm text-muted-foreground" title={saved.file}>
              {saved.file}
            </p>
          )}
          {problem && <Alert>{problem}</Alert>}
        </Notice>
      )}
    </>
  )
}
