import { useState } from 'react'
import { Pressable, Text, View } from 'react-native'
import { pickSessionFile } from '../../src/backend/chosen-file'

/** Android's own picker, and the deletion of what was chosen there. scripts/emulator presses both. */
export function ChosenFile() {
  const [state, setState] = useState('Nothing chosen')
  const [remove, setRemove] = useState<(() => Promise<boolean>) | null>(null)
  const choose = async () => {
    const file = await pickSessionFile()
    setState(file ? `Chosen: ${file.name}. ${file.byHand}` : 'Nothing chosen')
    setRemove(() => file?.delete ?? null)
  }
  const press = async () => setState((await remove?.()) ? 'It is gone' : 'It is still there')
  return (
    <View style={{ margin: 80, gap: 40 }}>
      <Text>{state}</Text>
      <Pressable accessibilityRole="button" onPress={() => void choose()}>
        <Text>Choose a file</Text>
      </Pressable>
      <Pressable accessibilityRole="button" onPress={() => void press()}>
        <Text>Delete what was chosen</Text>
      </Pressable>
    </View>
  )
}
