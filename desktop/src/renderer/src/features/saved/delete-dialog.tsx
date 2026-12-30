import { RemoveDialog } from '@/ui/dialog'
import { deleteTexts } from '@shared/ui/saved/delete-texts'
import { useHistoryStore } from '@shared/ui/saved/history-store'

/** Asks before the file of a saved video is deleted. */
export function DeleteDialog() {
  const { deleting, askToDelete, deleteFiles } = useHistoryStore()
  if (!deleting) return null
  const texts = deleteTexts(deleting)
  return (
    <RemoveDialog
      title={texts.title}
      keep={texts.keep}
      remove={texts.delete}
      onClose={() => askToDelete(null)}
      onRemove={() => void deleteFiles()}
    >
      <p className="font-semibold">{texts.name}</p>
      <p>{texts.note}</p>
    </RemoveDialog>
  )
}
