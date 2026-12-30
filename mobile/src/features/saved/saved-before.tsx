import { useHistoryStore } from '@shared/ui/saved/history-store'
import { useSavedBefore } from '@shared/ui/saved/saved-before'
import { useEffect } from 'react'
import { savedFile } from '../../platform/saving'
import { Button } from '../../ui/button'
import { Notice } from '../../ui/layout'
import { Alert, Status, Text } from '../../ui/text'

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
                <Button onPress={() => void open(saved, 'open')}>Open file</Button>
                <Button onPress={() => void open(saved, 'show')}>Show in folder</Button>
              </>
            )
          }
        >
          <Status>{text}</Status>
          {saved.bytes !== null && (
            <Text size="small" tone="muted">
              {savedFile(saved.file).name}
            </Text>
          )}
          {problem && <Alert>{problem}</Alert>}
        </Notice>
      )}
    </>
  )
}
