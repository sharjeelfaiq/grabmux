import { readSpeedLimit } from '@shared/speed-limit'
import { useAppStore } from '@shared/ui/app-store'
import { PIECES, SPEED, startOf, typeSpeed } from '@shared/ui/speed-choice'
import { UNTESTED_SETTING } from '@shared/ui/untested'
import { useState } from 'react'
import { View } from 'react-native'
import { Lines } from '../../ui/layout'
import { Switch } from '../../ui/switch'
import { Alert, Text } from '../../ui/text'
import { TextField } from '../../ui/text-field'
import { Row } from '../rows'
import { ConnectionTestRow, OnlyIPv4Row, ProxyRow } from './proxy-settings'

const NOTE =
  "Downloads then wait while you use mobile data, or a Wi-Fi that costs data, such as another phone's hotspot. You can still allow a single video. Reading the details of a video always works."

function SpeedLimit({ usual }: { usual: string }) {
  const [text, setText] = useState(usual)
  return (
    <Row name={SPEED.name} note={SPEED.note}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <TextField
          accessibilityLabel={SPEED.label}
          inputMode="decimal"
          style={{ width: 120 }}
          placeholder={SPEED.none}
          value={text}
          onChangeText={(typed) => {
            setText(typed)
            typeSpeed(typed)
          }}
        />
        <Text>{SPEED.unit}</Text>
      </View>
      {readSpeedLimit(text) === undefined && <Alert>{SPEED.problem}</Alert>}
    </Row>
  )
}

export function InternetSettings() {
  const { settings, setOnlyFreeConnection, setSeveralPieces, setUntestedSites } = useAppStore()
  if (!settings) return null
  return (
    <Lines>
      {[
        <Row
          key="wifi"
          name="Download only on Wi-Fi"
          note={NOTE}
          control={
            <Switch
              label="Download only on Wi-Fi"
              isOn={settings.onlyFreeConnection}
              onChange={(only) => void setOnlyFreeConnection(only)}
            />
          }
        />,
        <SpeedLimit key="speed" usual={startOf(settings)} />,
        <Row
          key="pieces"
          name={PIECES.name}
          note={PIECES.note}
          control={
            <Switch
              label={PIECES.name}
              isOn={settings.severalPieces}
              onChange={(several) => void setSeveralPieces(several)}
            />
          }
        />,
        <Row
          key="untested"
          name={UNTESTED_SETTING.name}
          note={UNTESTED_SETTING.note}
          control={
            <Switch
              label={UNTESTED_SETTING.name}
              isOn={settings.untestedSites}
              onChange={(may) => void setUntestedSites(may)}
            />
          }
        />,
        <ProxyRow key="proxy" />,
        <OnlyIPv4Row key="ipv4" />,
        <ConnectionTestRow key="test" />,
      ]}
    </Lines>
  )
}
