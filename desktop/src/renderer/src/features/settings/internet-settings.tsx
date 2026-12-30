import { FUNCTIONS } from '@shared/facts/app/functions'
import { Note, SettingLine, SwitchLine, SwitchRow } from '../../ui/rows/line'
import { ConnectionTestRow, OnlyIPv4Row, ProxyRow } from './proxy-settings'
import { Block } from '@/ui/rows/block'
import { Field } from '@/ui/text-field'
import { readSpeedLimit } from '@shared/facts/downloads/speed-limit'
import { useAppStore } from '@shared/ui/app/app-store'
import { proxyModes, useProxyMode } from '@shared/ui/internet/proxy-form'
import { PIECES, SPEED, startOf, typeSpeed } from '@shared/ui/downloads/speed-choice'
import { UNTESTED_SETTING } from '@shared/ui/sites/untested'
import { useState } from 'react'

function SpeedLimit({ usual }: { usual: string }) {
  const [text, setText] = useState(usual)
  const isWrong = readSpeedLimit(text) === undefined
  return (
    <>
      <Field
        aria-label={SPEED.label}
        inputMode="decimal"
        className="w-28 flex-none"
        placeholder={SPEED.none}
        value={text}
        problem={isWrong && SPEED.problem}
        onChange={({ target }) => {
          setText(target.value)
          typeSpeed(target.value)
        }}
        beside={SPEED.unit}
      />
      <Note>{SPEED.note}</Note>
    </>
  )
}

export function InternetSettings() {
  const { settings, setOnlyFreeConnection, setSeveralPieces, setUntestedSites } = useAppStore()
  const mode = useProxyMode()
  if (!settings) return null
  const { speedLimit } = settings
  return (
    <>
      <Block>
        <SwitchLine
          name="Download only without a data limit"
          note="Downloads wait while Windows calls the connection metered, as it does with many phone hotspots. You can still allow a single video. Reading the details of a video always works."
          isOn={settings.onlyFreeConnection}
          onChange={(only) => void setOnlyFreeConnection(only)}
        />
        <SettingLine
          name={SPEED.name}
          value={speedLimit ? `${speedLimit} ${SPEED.unit}` : SPEED.none}
        >
          <SpeedLimit usual={startOf(settings)} />
        </SettingLine>
        <SettingLine
          name={FUNCTIONS.proxy.name}
          value={proxyModes().find(({ value }) => value === mode)?.label}
        >
          <ProxyRow />
          <OnlyIPv4Row />
          <SwitchRow
            name={PIECES.name}
            note={PIECES.note}
            isOn={settings.severalPieces}
            onChange={setSeveralPieces}
          />
          <ConnectionTestRow />
        </SettingLine>
      </Block>
      <Block>
        <SwitchLine
          name={UNTESTED_SETTING.name}
          note={UNTESTED_SETTING.note}
          isOn={settings.untestedSites}
          onChange={(may) => void setUntestedSites(may)}
        />
      </Block>
    </>
  )
}
