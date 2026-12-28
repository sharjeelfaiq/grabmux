import { FUNCTIONS } from '@shared/facts/app/functions'
import { readSpeedLimit } from '@shared/facts/downloads/speed-limit'
import { useAppStore } from '@shared/ui/app/app-store'
import { proxyModes, useProxyMode } from '@shared/ui/internet/proxy-form'
import { PIECES, SPEED, startOf, typeSpeed } from '@shared/ui/downloads/speed-choice'
import { UNTESTED_SETTING } from '@shared/ui/sites/untested'
import { useState } from 'react'
import { View } from 'react-native'
import { Switch } from '../../ui/switch'
import { Alert, Text } from '../../ui/text'
import { TextField } from '../../ui/text-field'
import { Row } from '../../ui/rows/row'
import { Group } from '../../ui/rows/group'
import { Note, SettingLine, SwitchLine } from '../../ui/rows/line'
import { ConnectionTestRow, OnlyIPv4Row, ProxyRow } from './proxy-settings'

const NOTE =
  "Downloads then wait while you use mobile data, or a Wi-Fi that costs data, such as another phone's hotspot. You can still allow a single video. Reading the details of a video always works."

function SpeedLimit({ usual }: { usual: string }) {
  const [text, setText] = useState(usual)
  return (
    <>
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
      <Note>{SPEED.note}</Note>
    </>
  )
}

export function InternetSettings() {
  const { settings, setOnlyFreeConnection, setSeveralPieces, setUntestedSites } = useAppStore()
  const mode = useProxyMode()
  if (!settings) return null
  const { speedLimit } = settings
  const connection = proxyModes().find(({ value }) => value === mode)?.label
  return (
    <Group title="Internet">
      <SwitchLine
        name="Download only on Wi-Fi"
        note={NOTE}
        isOn={settings.onlyFreeConnection}
        onChange={(only) => void setOnlyFreeConnection(only)}
      />
      <SettingLine
        name={SPEED.name}
        value={speedLimit ? `${speedLimit} ${SPEED.unit}` : SPEED.none}
      >
        <SpeedLimit usual={startOf(settings)} />
      </SettingLine>
      <SettingLine name={FUNCTIONS.proxy.name} value={connection}>
        <ProxyRow />
        <OnlyIPv4Row />
        <Row
          name={PIECES.name}
          note={PIECES.note}
          control={
            <Switch
              label={PIECES.name}
              isOn={settings.severalPieces}
              onChange={(several) => void setSeveralPieces(several)}
            />
          }
        />
        <ConnectionTestRow />
      </SettingLine>
      <SwitchLine
        name={UNTESTED_SETTING.name}
        note={UNTESTED_SETTING.note}
        isOn={settings.untestedSites}
        onChange={(may) => void setUntestedSites(may)}
      />
    </Group>
  )
}
