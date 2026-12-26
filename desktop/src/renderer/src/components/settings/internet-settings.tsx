import { Row, Rows } from '@/components/rows'
import { ProxySettings } from '@/components/settings/proxy-settings'
import { Switch } from '@/components/ui/switch'
import { TextField } from '@/components/ui/text-field'
import { readSpeedLimit } from '@shared/speed-limit'
import { useAppStore } from '@shared/ui/app-store'
import { PIECES, SPEED, startOf, typeSpeed } from '@shared/ui/speed-choice'
import { UNTESTED_SETTING } from '@shared/ui/untested'
import { useState } from 'react'

function SpeedLimit({ usual }: { usual: string }) {
  const [text, setText] = useState(usual)
  const isWrong = readSpeedLimit(text) === undefined
  return (
    <Row
      name={SPEED.name}
      note={SPEED.note}
      control={
        <span className="flex items-center gap-2">
          <TextField
            aria-label={SPEED.label}
            aria-invalid={isWrong}
            inputMode="decimal"
            className="w-24"
            placeholder={SPEED.none}
            value={text}
            onChange={({ target }) => {
              setText(target.value)
              typeSpeed(target.value)
            }}
          />
          {SPEED.unit}
        </span>
      }
    >
      {isWrong && <p role="alert">{SPEED.problem}</p>}
    </Row>
  )
}

export function InternetSettings() {
  const { settings, setOnlyFreeConnection, setSeveralPieces, setUntestedSites } = useAppStore()
  if (!settings) return null
  return (
    <Rows>
      <Row
        name="Only without a data limit"
        note="Downloads wait while Windows calls the connection metered, as it does with many phone hotspots. You can still allow a single video. Reading the details of a video always works."
        control={
          <Switch
            label="Only without a data limit"
            isOn={settings.onlyFreeConnection}
            onChange={(only) => void setOnlyFreeConnection(only)}
          />
        }
      />
      <SpeedLimit usual={startOf(settings)} />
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
      <Row
        name={UNTESTED_SETTING.name}
        note={UNTESTED_SETTING.note}
        control={
          <Switch
            label={UNTESTED_SETTING.name}
            isOn={settings.untestedSites}
            onChange={(may) => void setUntestedSites(may)}
          />
        }
      />
      <ProxySettings />
    </Rows>
  )
}
