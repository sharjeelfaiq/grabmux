import { Button } from '../ui/button'
import { Dialog } from '../ui/dialog'
import { Text } from '../ui/text'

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
      <Button onPress={() => onStop(false)}>Stop and delete files</Button>
    </Dialog>
  )
}
