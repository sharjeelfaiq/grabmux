import { Button } from '../../ui/button'
import { Dialog } from '../../ui/above/dialog'
import { Text } from '../../ui/text'

interface StopDialogProps {
  onClose: () => void
  onStop: (keepPartialFiles: boolean) => void
}

export function StopDialog({ onClose, onStop }: StopDialogProps) {
  return (
    <Dialog title="Stop this download?" onClose={onClose}>
      <Text>You can keep the unfinished files, or delete them to free the space.</Text>
      <Button variant="default" onPress={onClose}>
        Keep downloading
      </Button>
      <Button onPress={() => onStop(true)}>Stop and keep files</Button>
      <Button isDeleting onPress={() => onStop(false)}>
        Stop and delete files
      </Button>
    </Dialog>
  )
}

/** What was recorded of a stream can also be saved, with the button beside this one. */
export function DiscardDialog({ onClose, onStop }: StopDialogProps) {
  return (
    <Dialog title="Delete this recording?" onClose={onClose}>
      <Text>Everything that was recorded so far is deleted.</Text>
      <Button variant="default" onPress={onClose}>
        Keep recording
      </Button>
      <Button isDeleting onPress={() => onStop(false)}>
        Stop and delete
      </Button>
    </Dialog>
  )
}
