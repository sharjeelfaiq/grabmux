import { useEffect } from 'react'
import { useSendStore } from '@shared/ui/send/send-store'
import { deviceLine, DEVICES_NOTE, sendName } from '@shared/ui/send/send-view'
import { Buttons, Note, Row, SettingLine } from '../../ui/rows/line'
import { Alert } from '../../ui/notice'
import { Button } from '@/ui/button'

/** The phones that the user has paired with this PC. */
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
        <Row
          key={device.id}
          name={device.name}
          note={deviceLine(device)}
          control={
            <Button aria-label={`Remove ${device.name}`} onClick={() => void forget(device.id)}>
              Remove
            </Button>
          }
        />
      ))}
      {problem && <Alert>{problem}</Alert>}
      <Buttons>
        <Button onClick={() => show([], 'phone')}>{sendName('phone')}</Button>
      </Buttons>
    </SettingLine>
  )
}
