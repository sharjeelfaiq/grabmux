import { useDownloadButtons } from '@shared/ui/download-page'
import { View } from 'react-native'
import { Button } from '../../ui/button'
import { askForNotifications } from '../app/notification-permission'

/** While something is being downloaded, another video can only wait for its turn. */
export function DownloadButtons() {
  const { canStart, isOff, start, add, startLabel, addLabel } = useDownloadButtons()
  if (!canStart && addLabel) {
    return (
      <Button variant="default" isLarge disabled={isOff} onPress={() => void add()}>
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
        onPress={() => void askForNotifications().then(start)}
      >
        {startLabel}
      </Button>
      {addLabel && (
        <Button
          variant="plain"
          accessibilityLabel={`Later: ${addLabel}`}
          disabled={isOff}
          onPress={() => void add()}
        >
          Later
        </Button>
      )}
    </View>
  )
}
