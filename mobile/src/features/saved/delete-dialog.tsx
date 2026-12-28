import { deleteTexts } from '@shared/ui/saved/delete-texts'
import { useHistoryStore } from '@shared/ui/saved/history-store'
import { Button } from '../../ui/button'
import { Dialog } from '../../ui/above/dialog'
import { Text } from '../../ui/text'

/** Asks before the file of a saved video is deleted. */
export function DeleteDialog() {
  const { deleting, askToDelete, deleteFiles } = useHistoryStore()
  if (!deleting) return null
  const texts = deleteTexts(deleting)
  const close = () => askToDelete(null)
  return (
    <Dialog title={texts.title} onClose={close}>
      <Text isBold>{texts.name}</Text>
      <Text>{texts.note}</Text>
      <Button variant="default" onPress={close}>
        {texts.keep}
      </Button>
      <Button isDeleting onPress={() => void deleteFiles()}>
        {texts.delete}
      </Button>
    </Dialog>
  )
}
