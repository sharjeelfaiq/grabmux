import { useState } from 'react'
import type { HistoryList } from '@shared/api'
import { useHistoryStore } from '@shared/ui/saved/history-store'
import { RENAME, renameTexts } from '@shared/ui/files/name-choices'
import { MAX_VIDEO_NAME } from '@shared/facts/files/video-name'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { TextField } from '@/components/ui/text-field'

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
    <Dialog title={RENAME} onClose={close}>
      <form
        className="mt-3 grid gap-3"
        onSubmit={(event) => {
          event.preventDefault()
          void rename(name)
        }}
      >
        <label className="grid gap-1.5 font-semibold">
          Name
          <TextField
            autoFocus
            className="font-normal"
            dir="auto"
            value={name}
            maxLength={MAX_VIDEO_NAME}
            onChange={({ target }) => setName(target.value)}
          />
        </label>
        {onSite && <p className="wrap-anywhere">{onSite}</p>}
        <p className="text-sm text-muted-foreground">{note}</p>
        {renameProblem && (
          <p role="alert" className="text-destructive">
            {renameProblem}
          </p>
        )}
        <div className="mt-2 flex flex-wrap gap-2">
          <Button type="submit" variant="default">
            {RENAME}
          </Button>
          <Button onClick={close}>Cancel</Button>
        </div>
      </form>
    </Dialog>
  )
}
