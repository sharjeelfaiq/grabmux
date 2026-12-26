import { CRASH, CRASH_REPORT } from '@shared/ui/crash'
import { useEffect, useState } from 'react'
import { Button } from '../../ui/button'
import { Wrap } from '../../ui/layout'
import { Status, Text } from '../../ui/text'
import { SettingLine } from './line'

/** Only there after an error that nobody expected. */
export function CrashReport() {
  const [count, setCount] = useState(0)
  const [isCopied, setIsCopied] = useState(false)
  useEffect(() => void grabmux.countCrashes().then(setCount), [])
  if (count === 0) return null
  return (
    <SettingLine name={CRASH_REPORT.name}>
      <Text>{CRASH_REPORT.note}</Text>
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
