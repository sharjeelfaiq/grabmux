import { useState } from 'react'
import type { HistoryList } from '@shared/api'
import { useHistoryStore } from '@shared/ui/saved/history-store'
import { RENAME, renameTexts } from '@shared/ui/files/name-choices'
import { MAX_VIDEO_NAME } from '@shared/facts/files/video-name'
import { Button } from '@/ui/button'
import { Dialog } from '@/ui/dialog'
import { Field } from '@/ui/text-field'

/** Another name for a saved video and its files. */
export function RenameDialog() {
  const item = useHistoryStore((state) => state.renaming)
  return item && <RenameForm key={item.id} item={item} />
}

function RenameForm({ item }: { item: HistoryList[number] }) {
  const { askForName, rename, renameProblem } = useHistoryStore()
  const { value, note, onSite } = renameTexts(item)
  const [name, setName] = useState(value)
  const close = () => askForName(null)
  return (
    <Dialog
      title={RENAME}
      onClose={close}
      onSubmit={() => void rename(name)}
      buttons={
        <>
          <Button type="submit" variant="default">
            {RENAME}
          </Button>
          <Button onClick={close}>Cancel</Button>
        </>
      }
    >
      <Field
        label="Name"
        dir="auto"
        value={name}
        maxLength={MAX_VIDEO_NAME}
        problem={renameProblem}
        onChange={({ target }) => setName(target.value)}
      />
      {onSite && <p>{onSite}</p>}
      <p className="text-sm text-muted-foreground">{note}</p>
    </Dialog>
  )
}
