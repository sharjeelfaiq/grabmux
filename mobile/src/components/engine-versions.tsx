import {
  CHANNELS,
  createEngineVersions,
  engineSummary,
  hasEngineUpdate,
} from '@shared/ui/engine-versions'
import { useEffect, useState } from 'react'
import { Button } from '../ui/button'
import { RadioChoices } from '../ui/choice'
import { Status, Text } from '../ui/text'
import { WithAction } from './rows'

export function EngineVersions() {
  const [useEngineVersions] = useState(createEngineVersions)
  const { status, busy, load, check, installUpdate, goBack, changeChannel } = useEngineVersions()
  useEffect(() => void load(), [load])

  return (
    <>
      <WithAction
        action={
          <>
            {hasEngineUpdate(status) && (
              <Button
                variant="default"
                disabled={busy !== null}
                onPress={() => void installUpdate()}
              >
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
                    disabled={busy !== null}
                    onPress={() => void goBack(name)}
                  >
                    Use version {previous}
                  </Button>
                ),
            )}
          </>
        }
      >
        {status?.engines.map(({ name, installed, update }) => (
          <Text key={name}>
            {name} {installed}
            {name === 'yt-dlp' && status.channel === 'preview' && ' (preview)'}
            {update && `. Version ${update} is available`}
          </Text>
        ))}
        {status && <Status tone="muted">{busy ?? engineSummary(status)}</Status>}
      </WithAction>
      {status && (
        <>
          <RadioChoices
            label="yt-dlp versions"
            choices={CHANNELS}
            chosen={status.channel}
            onChange={(channel) => void changeChannel(channel)}
          />
          <Text size="small" tone="muted">
            Preview versions of yt-dlp have repairs earlier than stable ones, but they can also have
            new faults. Grabmux tests each version before it uses it and keeps the one before.
          </Text>
        </>
      )}
    </>
  )
}
