import { askHealthLines, CRASH, HEALTH } from '@shared/ui/problems/crash'
import { useEffect, useState } from 'react'
import { Button } from '../../ui/button'
import { Wrap } from '../../ui/layout'
import { Status, Text } from '../../ui/text'
import { SettingLine } from '../../ui/rows/line'

/** How the last downloads ended, and the errors that nobody expected. */
export function HealthReport() {
  const [lines, setLines] = useState<string[]>([])
  const [isCopied, setIsCopied] = useState(false)
  useEffect(() => void askHealthLines().then(setLines), [])
  if (lines.length === 0) return null
  return (
    <SettingLine name={HEALTH.name}>
      {lines.map((line) => (
        <Text key={line}>{line}</Text>
      ))}
      <Text>{HEALTH.note}</Text>
      <Wrap>
        <Button
          variant="quiet"
          onPress={() => void grabmux.copyCrashes().then(() => setIsCopied(true))}
        >
          {CRASH.copy}
        </Button>
      </Wrap>
      {isCopied && <Status>{CRASH.copied}</Status>}
    </SettingLine>
  )
}
