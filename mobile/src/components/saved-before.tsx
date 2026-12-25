import { useHistoryStore } from '@shared/ui/history-store'
import { useSavedBefore } from '@shared/ui/saved-before'
import { useEffect } from 'react'
import { Button } from '../ui/button'
import { Notice } from '../ui/layout'
import { Alert, Status } from '../ui/text'

/** Says that this video was saved before. It can be saved again all the same. */
export function SavedBefore() {
  const { videoId, saved, text, inQueue } = useSavedBefore()
  const { problem, load, open } = useHistoryStore()
  // The file may have been moved since the list was read.
  useEffect(() => void load(), [load, videoId])
  if (!saved && !inQueue) return null
  return (
    <>
      {inQueue && (
        <Notice>
          <Status>{inQueue}</Status>
        </Notice>
      )}
      {saved && (
        <Notice
          action={
            saved.bytes !== null && (
              <>
                <Button onPress={() => void open({ id: saved.id, action: 'open' })}>
                  Open file
                </Button>
                <Button onPress={() => void open({ id: saved.id, action: 'show' })}>
                  Show in folder
                </Button>
              </>
            )
          }
        >
          <Status>{text}</Status>
          {problem && <Alert>{problem}</Alert>}
        </Notice>
      )}
    </>
  )
}
