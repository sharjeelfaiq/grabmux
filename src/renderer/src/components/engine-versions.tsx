import { useEffect, useState } from 'react'
import type { EngineStatus } from '@shared/api'
import { Button } from '@/components/ui/button'

const dateText = (time: number) =>
  new Date(time).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })

export function EngineVersions() {
  const [status, setStatus] = useState<EngineStatus | null>(null)
  const [isChecking, setIsChecking] = useState(false)
  useEffect(() => void window.grabmux.getEngines().then(setStatus), [])

  const checkNow = async () => {
    setIsChecking(true)
    setStatus(await window.grabmux.checkEngines())
    setIsChecking(false)
  }

  return (
    <>
      <table>
        <tbody>
          {status?.engines.map(({ name, installed, update }) => (
            <tr key={name}>
              <th scope="row" className="pr-8 text-left font-normal">
                {name === 'deno' ? 'Deno' : name}
              </th>
              <td className="pr-8 tabular-nums">{installed}</td>
              <td>{update && `Version ${update} is available`}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {status && (
        <p role="status" className="text-muted-foreground">
          {isChecking ? 'Checking for updates' : summary(status)}
        </p>
      )}
      <div className="pt-2">
        <Button disabled={isChecking} onClick={() => void checkNow()}>
          Check now
        </Button>
      </div>
    </>
  )
}

function summary({ engines, checkedAt, problem }: EngineStatus): string {
  if (problem) return problem
  if (checkedAt === null) return 'Not checked for updates yet.'
  const isCurrent = engines.every(({ update }) => update === null)
  return `${isCurrent ? 'Up to date. ' : ''}Last checked ${dateText(checkedAt)}.`
}
