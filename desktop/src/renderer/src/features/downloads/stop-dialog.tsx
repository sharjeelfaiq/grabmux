import { Button } from '@/ui/button'
import { Dialog, RemoveButton, RemoveDialog } from '@/ui/dialog'

interface StopDialogProps {
  onClose: () => void
  onStop: (keepPartialFiles: boolean) => void
}

export function StopDialog({ onClose, onStop }: StopDialogProps) {
  return (
    <Dialog
      title="Stop this download?"
      onClose={onClose}
      buttons={
        <>
          <Button variant="default" onClick={onClose}>
            Keep downloading
          </Button>
          <Button onClick={() => onStop(true)}>Stop and keep files</Button>
          <RemoveButton onClick={() => onStop(false)}>Stop and delete files</RemoveButton>
        </>
      }
    >
      <p>You can keep the unfinished files, or delete them to free the space.</p>
    </Dialog>
  )
}

/** What was recorded of a stream can also be saved, with the button beside this one. */
export const DiscardDialog = ({ onClose, onStop }: StopDialogProps) => (
  <RemoveDialog
    title="Delete this recording?"
    keep="Keep recording"
    remove="Stop and delete"
    onClose={onClose}
    onRemove={() => onStop(false)}
  >
    <p>Everything that was recorded so far is deleted.</p>
  </RemoveDialog>
)
