import { useEffect, useState } from 'react'
import type { EngineStatus } from '@shared/api'
import { WithAction } from '@/components/rows'
import { Button } from '@/components/ui/button'
import { dateInSentence } from '@/lib/date-text'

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

  useEffect(() => {
    void window.grabmux.getEngines().then((status) => {
      setStatus(status)
      // The check at the start is still running, so wait for its answer.
      if (status.isChecking) void run('Checking for updates', window.grabmux.checkEngines)
    })
  }, [])

  return (
    <WithAction
      action={
        <>
          {hasUpdate && (
            <Button
              variant="default"
              disabled={busy !== null}
              onClick={() =>
                void run('Installing and testing the update', window.grabmux.installEngines)
              }
            >
              Install update
            </Button>
          )}
          <Button
            disabled={busy !== null}
            onClick={() => void run('Checking for updates', window.grabmux.checkEngines)}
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
              <th scope="row" className="pr-4 text-left font-normal">
                {name === 'deno' ? 'Deno' : name}
              </th>
              <td className="pr-4 tabular-nums">{installed}</td>
              <td className="pr-4">{update && `Version ${update} is available`}</td>
              <td>
                {previous && (
                  <button
                    type="button"
                    disabled={busy !== null}
                    className="underline hover:text-muted-foreground"
                    onClick={() =>
                      void run('Changing the version', () =>
                        window.grabmux.usePreviousEngine({ name }),
                      )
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
      {status && (
        <p role="status" className="text-muted-foreground">
          {busy ?? summary(status)}
        </p>
      )}
    </WithAction>
  )
}

function summary({ engines, checkedAt, problem }: EngineStatus): string {
  if (problem) return problem
  if (checkedAt === null) return 'Not checked for updates yet.'
  const isCurrent = engines.every(({ update }) => update === null)
  return `${isCurrent ? 'Up to date. ' : ''}Last checked ${dateInSentence(checkedAt)}.`
}
