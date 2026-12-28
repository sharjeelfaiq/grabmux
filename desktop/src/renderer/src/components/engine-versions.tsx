import { useEffect, useState } from 'react'
import { Row } from '@/components/settings/line'
import { Button } from '@/components/ui/button'
import { RadioChoices } from '@/components/ui/radio-choices'
import {
  CHANNELS,
  createEngineVersions,
  engineSummary,
  hasEngineUpdate,
} from '@shared/ui/engines/engine-versions'

export function EngineVersions() {
  const [useEngineVersions] = useState(createEngineVersions)
  const { status, busy, load, check, installUpdate, goBack, changeChannel } = useEngineVersions()
  useEffect(() => void load(), [load])
  return (
    <Row
      name="Download engine"
      control={
        <div className="flex flex-wrap gap-2">
          {hasEngineUpdate(status) && (
            <Button variant="default" disabled={busy !== null} onClick={() => void installUpdate()}>
              Install update
            </Button>
          )}
          <Button disabled={busy !== null} onClick={() => void check()}>
            Check now
          </Button>
        </div>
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
                    onClick={() => void goBack(name)}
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
        <>
          <p role="status" className="text-sm text-muted-foreground">
            {busy ?? engineSummary(status)}
          </p>
          <div className="flex pt-2">
            <RadioChoices
              label="yt-dlp versions"
              choices={CHANNELS}
              chosen={status.channel}
              onChange={(channel) => void changeChannel(channel)}
            />
          </div>
          <p className="max-w-[62ch] text-sm text-muted-foreground">
            Preview versions of yt-dlp have repairs earlier than stable ones, but they can also have
            new faults. Grabmux tests each version before it uses it and keeps the one before.
          </p>
        </>
      )}
    </Row>
  )
}
