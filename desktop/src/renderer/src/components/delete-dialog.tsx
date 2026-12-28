import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { deleteTexts } from '@shared/ui/saved/history-list'
import { useHistoryStore } from '@shared/ui/saved/history-store'

/** Asks before the file of a saved video is deleted. */
export function DeleteDialog() {
  const { deleting, askToDelete, deleteFiles } = useHistoryStore()
  if (!deleting) return null
  const texts = deleteTexts(deleting)
  const close = () => askToDelete(null)
  return (
    <Dialog title={texts.title} onClose={close}>
      <p className="mt-2 font-semibold wrap-anywhere">{texts.name}</p>
      <p className="mt-1">{texts.note}</p>
      <div className="mt-5 flex flex-wrap gap-2">
        <Button variant="default" onClick={close}>
          {texts.keep}
        </Button>
        <Button onClick={() => void deleteFiles()}>{texts.delete}</Button>
      </div>
    </Dialog>
  )
}
