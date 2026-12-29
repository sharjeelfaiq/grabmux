import { useEffect, useState } from 'react'
import type { TerminalSetup } from '@shared/api'
import { FUNCTIONS } from '@shared/facts/app/functions'
import { CopyRow } from '@/ui/copy-row'
import { Note, SettingLine } from '@/ui/rows/line'

/** Says that there is a command for the terminal, and how to begin with it. */
export function TerminalSettings() {
  const [setup, setSetup] = useState<TerminalSetup | null>(null)
  useEffect(() => void grabmux.getTerminalSetup().then(setSetup), [])
  return (
    <SettingLine
      name={FUNCTIONS.terminal.name}
      value={setup ? (setup.isOn ? 'On' : 'Off') : undefined}
    >
      <Note>{FUNCTIONS.terminal.text} It does what you have chosen here in Settings.</Note>
      {setup && !setup.isOn && (
        <CopyRow
          name="Switching it on"
          note="Run this once in PowerShell, and then open a new window of it."
          text={setup.switchOn}
          copy={() => grabmux.copyTerminalLine({ line: 'switchOn' })}
        />
      )}
      {setup && (
        <CopyRow
          name="Example"
          note="The quotation marks belong to it. For everything else it can do, type grabmux --help."
          text={setup.example}
          copy={() => grabmux.copyTerminalLine({ line: 'example' })}
        />
      )}
    </SettingLine>
  )
}
