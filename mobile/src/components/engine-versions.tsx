import type { EngineChannel, EngineStatus } from '@shared/api'
import { dateInSentence } from '@shared/ui/date-text'
import { useEffect, useState } from 'react'
import { Button } from '../ui/button'
import { RadioChoices } from '../ui/choice'
import { Status, Text } from '../ui/text'
import { WithAction } from './rows'

const CHANNELS = [
  { value: 'stable', label: 'Stable' },
  { value: 'preview', label: 'Preview' },
] as const

export function EngineVersions() {
  const [status, setStatus] = useState<EngineStatus | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const hasUpdate = status?.engines.some(({ update }) => update !== null)
  const run = async (text: string, action: () => Promise<EngineStatus>) => {
    setBusy(text)
    try {
      setStatus(await action())
    } finally {
      setBusy(null)
    }
  }

  const changeChannel = (channel: EngineChannel) => {
    if (busy !== null || channel === status?.channel) return
    const text =
      channel === 'preview' ? 'Installing and testing the preview' : 'Changing the version'
    void run(text, () => grabmux.useEngineChannel({ channel }))
  }

  useEffect(() => {
    void grabmux.getEngines().then((status) => {
      setStatus(status)
      // The check at the start is still running, so wait for its answer.
      if (status.isChecking) void run('Checking for updates', () => grabmux.checkEngines())
    })
  }, [])

  return (
    <>
      <WithAction
        action={
          <>
            {hasUpdate && (
              <Button
                variant="default"
                disabled={busy !== null}
                onPress={() =>
                  void run('Installing and testing the update', () => grabmux.installEngines())
                }
              >
                Install update
              </Button>
            )}
            <Button
              disabled={busy !== null}
              onPress={() => void run('Checking for updates', () => grabmux.checkEngines())}
            >
              Check now
            </Button>
            {status?.engines.map(
              ({ name, previous }) =>
                previous && (
                  <Button
                    key={name}
                    variant="link"
                    disabled={busy !== null}
                    onPress={() =>
                      void run('Changing the version', () => grabmux.usePreviousEngine({ name }))
                    }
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
        {status && <Status tone="muted">{busy ?? summary(status)}</Status>}
      </WithAction>
      {status && (
        <>
          <RadioChoices
            label="yt-dlp versions"
            choices={CHANNELS}
            chosen={status.channel}
            onChange={changeChannel}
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

function summary({ engines, checkedAt, problem }: EngineStatus): string {
  if (problem) return problem
  if (checkedAt === null) return 'Not checked for updates yet.'
  const isCurrent = engines.every(({ update }) => update === null)
  return `${isCurrent ? 'Up to date. ' : ''}Last checked ${dateInSentence(checkedAt)}.`
}
