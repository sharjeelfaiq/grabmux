import { useEffect, useState } from 'react'
import type { EngineChannel, EngineStatus } from '@shared/api'
import { WithAction } from '@/components/rows'
import { Button } from '@/components/ui/button'
import { RadioChoices } from '@/components/ui/radio-choices'
import { dateInSentence } from '@shared/ui/date-text'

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
      if (status.isChecking) void run('Checking for updates', grabmux.checkEngines)
    })
  }, [])

  return (
    <>
      <WithAction
        isTable
        action={
          <>
            {hasUpdate && (
              <Button
                variant="default"
                disabled={busy !== null}
                onClick={() =>
                  void run('Installing and testing the update', grabmux.installEngines)
                }
              >
                Install update
              </Button>
            )}
            <Button
              disabled={busy !== null}
              onClick={() => void run('Checking for updates', grabmux.checkEngines)}
            >
              Check now
            </Button>
          </>
        }
      >
        <table>
          <tbody>
            {status?.engines.map(({ name, installed, update, previous }) => (
              <tr key={name}>
                <th scope="row" className="pr-4 text-left font-normal whitespace-nowrap">
                  {name === 'deno' ? 'Deno' : name}
                </th>
                <td className="pr-4 tabular-nums">
                  {installed}
                  {name === 'yt-dlp' && status.channel === 'preview' && ' (preview)'}
                </td>
                <td className="pr-4">{update && `Version ${update} is available`}</td>
                <td>
                  {previous && (
                    <button
                      type="button"
                      disabled={busy !== null}
                      className="underline hover:text-muted-foreground"
                      onClick={() =>
                        void run('Changing the version', () => grabmux.usePreviousEngine({ name }))
                      }
                    >
                      Use version {previous}
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </WithAction>
      {status && (
        <>
          <p role="status" className="text-muted-foreground">
            {busy ?? summary(status)}
          </p>
          <RadioChoices
            label="yt-dlp versions"
            choices={CHANNELS}
            chosen={status.channel}
            onChange={changeChannel}
          />
          <p className="text-muted-foreground">
            Preview versions of yt-dlp have repairs earlier than stable ones, but they can also have
            new faults. Grabmux tests each version before it uses it and keeps the one before.
          </p>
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
