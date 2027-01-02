import { useDownloadButtons } from '@shared/ui/download-page'
import { useDownloadStore } from '@shared/ui/downloads/download-store'
import { View } from 'react-native'
import { askForNotifications } from '../features/app/notification-permission'
import { Button } from '../ui/button'
import { Alert } from '../ui/text'

/** Beside the button that was pressed, because the choices can be longer than the screen. */
export function DownloadRefusal() {
  const { download } = useDownloadStore()
  return download.status === 'idle' && download.refusal ? <Alert>{download.refusal}</Alert> : null
}

/** While something is being downloaded, another video can only wait for its turn. */
export function DownloadButtons() {
  const { canStart, isOff, pressed, start, add, startLabel, addLabel } = useDownloadButtons()
  if (!canStart && addLabel) {
    return (
      <Button
        variant="default"
        isLarge
        disabled={isOff}
        isBusy={pressed === 'add'}
        onPress={() => void add()}
      >
        {addLabel}
      </Button>
    )
  }
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <Button
        variant="default"
        isLarge
        style={{ flex: 1 }}
        disabled={isOff}
        isBusy={pressed === 'start'}
        onPress={() => void start(askForNotifications)}
      >
        {startLabel}
      </Button>
      {addLabel && (
        <Button
          variant="plain"
          accessibilityLabel={`Later: ${addLabel}`}
          disabled={isOff}
          isBusy={pressed === 'add'}
          onPress={() => void add()}
        >
          Later
        </Button>
      )}
    </View>
  )
}
