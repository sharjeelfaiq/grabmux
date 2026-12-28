import { useEffect, useState } from 'react'
import { Buttons, Note, SettingLine } from '@/components/settings/line'
import { Button } from '@/components/ui/button'
import { askHealthLines, CRASH, HEALTH } from '@shared/ui/problems/crash'

/** How the last downloads ended, and the errors that nobody expected. */
export function HealthReport() {
  const [lines, setLines] = useState<string[]>([])
  const [isCopied, setIsCopied] = useState(false)
  useEffect(() => void askHealthLines().then(setLines), [])
  if (lines.length === 0) return null
  return (
    <SettingLine name={HEALTH.name}>
      {lines.map((line) => (
        <p key={line}>{line}</p>
      ))}
      <Note>{HEALTH.note}</Note>
      <Buttons>
        <Button onClick={() => void grabmux.copyCrashes().then(() => setIsCopied(true))}>
          {CRASH.copy}
        </Button>
      </Buttons>
      <p role="status">{isCopied && CRASH.copied}</p>
    </SettingLine>
  )
}
