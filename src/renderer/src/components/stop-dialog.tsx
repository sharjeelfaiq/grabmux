import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'

interface StopDialogProps {
  onClose: () => void
  onStop: (keepPartialFiles: boolean) => void
}

export function StopDialog({ onClose, onStop }: StopDialogProps) {
  return (
    <Dialog title="Stop this download?" onClose={onClose}>
      <p className="mt-2">You can keep the unfinished files, or delete them to free the space.</p>
      <div className="mt-5 flex flex-wrap gap-2">
        <Button variant="default" onClick={onClose}>
          Keep downloading
        </Button>
        <Button onClick={() => onStop(true)}>Stop and keep files</Button>
        <Button onClick={() => onStop(false)}>Stop and delete files</Button>
      </div>
    </Dialog>
  )
}
