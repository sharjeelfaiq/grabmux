import {
  CHANNELS,
  createEngineVersions,
  engineSummary,
  hasEngineUpdate,
  renewalNote,
  renewedLines,
} from '@shared/ui/engines/engine-versions'
import { FUNCTIONS } from '@shared/facts/app/functions'
import { useAppStore } from '@shared/ui/app/app-store'
import { useEffect, useState } from 'react'
import { View } from 'react-native'
import { Button } from '../../ui/button'
import { RadioChoices } from '../../ui/choice'
import { Status, Text } from '../../ui/text'
import { Row } from '../../ui/rows/row'
import { Switch } from '../../ui/switch'

export function EngineVersions() {
  const [useEngineVersions] = useState(createEngineVersions)
  const engine = useEngineVersions()
  const { status, busy, load, check, installUpdate, goBack, changeChannel } = engine
  const settings = useAppStore((state) => state.settings)
  useEffect(() => void load(), [load])

  const { name } = FUNCTIONS.renewal
  return (
    <>
      <Row
        name={name}
        note={renewalNote(status)}
        control={
          <Switch
            label={name}
            isOn={settings?.renewsItself ?? false}
            onChange={(isOn) => void engine.changeRenewal(isOn)}
          />
        }
      />
      <Row name="Download engine">
        <View>
          {status?.engines.map(({ name, installed, update }) => (
            <Text key={name}>
              {name} {installed}
              {name === 'yt-dlp' && status.channel === 'preview' && ' (preview)'}
              {update && `. Version ${update} is available`}
            </Text>
          ))}
          {status && (
            <Status size="small" tone="muted">
              {busy ?? engineSummary(status)}
            </Status>
          )}
          {renewedLines(status).map((line) => (
            <Text key={line} size="small" tone="muted">
              {line}
            </Text>
          ))}
        </View>
        {hasEngineUpdate(status) && (
          <Button variant="default" disabled={busy !== null} onPress={() => void installUpdate()}>
            Install update
          </Button>
        )}
        <Button disabled={busy !== null} onPress={() => void check()}>
          Check now
        </Button>
        {status?.engines.map(
          ({ name, previous }) =>
            previous && (
              <Button
                key={name}
                variant="link"
                style={{ alignSelf: 'flex-start' }}
                disabled={busy !== null}
                onPress={() => void goBack(name)}
              >
                Use version {previous}
              </Button>
            ),
        )}
        {status && (
          <>
            <RadioChoices
              label="yt-dlp versions"
              choices={CHANNELS}
              chosen={status.channel}
              onChange={(channel) => void changeChannel(channel)}
            />
            <Text size="small" tone="muted">
              Preview versions of yt-dlp have repairs earlier than stable ones, but they can also
              have new faults. Grabmux tests each version before it uses it and keeps the one
              before.
            </Text>
          </>
        )}
      </Row>
    </>
  )
}
