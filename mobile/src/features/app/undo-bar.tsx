import { removalText, useUndoStore } from '@shared/ui/common/undo-store'
import { View } from 'react-native'
import { DarkButton, DarkLine } from '../../ui/above/dark-line'
import { IconButton } from '../../ui/icon'
import { Text } from '../../ui/text'

/** Says what was removed, and brings it back. It stays until it is used, closed or left behind. */
export function UndoBar() {
  const { removal, undo, close } = useUndoStore()
  if (!removal) return null
  return (
    <DarkLine>
      {/* With large text, the buttons stand below the words. */}
      <View style={{ flex: 1, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' }}>
        <Text tone="onChosen" style={{ flex: 1, minWidth: 140 }} numberOfLines={2}>
          {removalText(removal)}
        </Text>
        <View style={{ flexDirection: 'row', marginLeft: 'auto' }}>
          <DarkButton onPress={() => void undo()}>Undo</DarkButton>
          <IconButton name="close" size={22} colour="background" label="Close" onPress={close} />
        </View>
      </View>
    </DarkLine>
  )
}
