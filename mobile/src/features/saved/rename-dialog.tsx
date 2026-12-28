import type { HistoryList } from '@shared/api'
import { useHistoryStore } from '@shared/ui/saved/history-store'
import { RENAME, renameTexts } from '@shared/ui/files/name-choices'
import { MAX_VIDEO_NAME } from '@shared/facts/files/video-name'
import { useState } from 'react'
import { Button } from '../../ui/button'
import { Dialog } from '../../ui/above/dialog'
import { Alert, Text } from '../../ui/text'
import { TextField } from '../../ui/text-field'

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
  const save = () => void rename(name)
  return (
    <Dialog title={RENAME} onClose={close}>
      <Text isBold>Name</Text>
      <TextField
        accessibilityLabel="Name"
        autoFocus
        multiline
        submitBehavior="submit"
        value={name}
        maxLength={MAX_VIDEO_NAME}
        onChangeText={setName}
        onSubmitEditing={save}
      />
      {onSite && <Text>{onSite}</Text>}
      <Text tone="muted">{note}</Text>
      {renameProblem && <Alert>{renameProblem}</Alert>}
      <Button variant="default" onPress={save}>
        {RENAME}
      </Button>
      <Button onPress={close}>Cancel</Button>
    </Dialog>
  )
}
