import { useSendStore } from '@shared/ui/send/send-store'
import { deviceLine, DEVICES_NOTE, sendName } from '@shared/ui/send/send-view'
import { useEffect } from 'react'
import { View } from 'react-native'
import { Button } from '../../ui/button'
import { Alert, Text } from '../../ui/text'
import { Note, SettingLine } from '../../ui/rows/line'

/** The PCs that the user has paired with this phone. */
export function DevicesLine() {
  const { devices, problem, loadDevices, forget, show } = useSendStore()
  useEffect(() => void loadDevices(), [loadDevices])
  return (
    <SettingLine
      name="Paired devices"
      value={devices.length > 0 ? devices.map(({ name }) => name).join(', ') : 'None'}
    >
      <Note>{DEVICES_NOTE}</Note>
      {devices.map((device) => (
        <View key={device.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
          <View style={{ flex: 1 }}>
            <Text isBold>{device.name}</Text>
            <Note>{deviceLine(device)}</Note>
          </View>
          <Button
            accessibilityLabel={`Remove ${device.name}`}
            onPress={() => void forget(device.id)}
          >
            Remove
          </Button>
        </View>
      ))}
      {problem && <Alert>{problem}</Alert>}
      <Button onPress={() => show([], 'pc')}>{sendName('pc')}</Button>
    </SettingLine>
  )
}
