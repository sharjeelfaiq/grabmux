import { useEffect, useState } from 'react'
import type { AiSetup } from '@shared/api'
import { useAppStore } from '@shared/ui/app/app-store'
import { CopyRow } from '@/ui/copy-row'
import { SettingLine, SwitchRow } from '../../ui/line'

const APPS: { app: keyof AiSetup; name: string; how: string }[] = [
  {
    app: 'desktop',
    name: 'Claude Desktop',
    how: 'Open its settings, choose Developer and then Edit Config, and add these lines to the file. Then start Claude Desktop again.',
  },
  { app: 'code', name: 'Claude Code', how: 'Run this once in PowerShell.' },
]

/** Lets AI apps on this PC save videos, and shows what they need for it. */
export function AiSettings() {
  const { settings, setAiApps } = useAppStore()
  const isOn = settings?.aiApps === true
  return (
    <SettingLine name="AI apps" value={isOn ? 'Allowed' : 'Off'}>
      <SwitchRow
        name="Let AI apps save videos"
        note="An AI app on this PC, like Claude, can then read a link and the text of a video, save the video and stop it. It cannot delete saved videos, change settings or see your sign-ins. The titles, texts and file names that it asks for go to the company behind the AI app."
        isOn={isOn}
        onChange={setAiApps}
      />
      {isOn && <Setup />}
    </SettingLine>
  )
}

function Setup() {
  const [setup, setSetup] = useState<AiSetup | null>(null)
  useEffect(() => void grabmux.getAiSetup().then(setSetup), [])
  if (!setup) return null
  return APPS.map(({ app, name, how }) => (
    <CopyRow
      key={app}
      name={name}
      note={how}
      text={setup[app]}
      copy={() => grabmux.copyAiSetup({ app })}
    />
  ))
}
