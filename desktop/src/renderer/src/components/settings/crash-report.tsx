import { useEffect, useState } from 'react'
import { Buttons, Note, SettingLine } from '@/components/settings/line'
import { Button } from '@/components/ui/button'
import { CRASH, CRASH_REPORT } from '@shared/ui/crash'

/** Only there after an error that nobody expected. */
export function CrashReport() {
  const [count, setCount] = useState(0)
  const [isCopied, setIsCopied] = useState(false)
  useEffect(() => void grabmux.countCrashes().then(setCount), [])
  if (count === 0) return null
  return (
    <SettingLine name={CRASH_REPORT.name}>
      <Note>{CRASH_REPORT.note}</Note>
      <Buttons>
        <Button onClick={() => void grabmux.copyCrashes().then(() => setIsCopied(true))}>
          {CRASH.copy}
        </Button>
      </Buttons>
      <p role="status">{isCopied && CRASH.copied}</p>
    </SettingLine>
  )
}
