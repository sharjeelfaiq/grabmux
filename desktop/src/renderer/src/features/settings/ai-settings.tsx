import { useEffect, useState } from 'react'
import type { AiSetup } from '@shared/api'
import { useAppStore } from '@shared/ui/app/app-store'
import { Button } from '@/ui/button'
import { CopyRow } from '@/ui/copy-row'
import { Row, SettingLine, SwitchRow } from '../../ui/rows/line'
import { AiActivity } from './ai-activity'

const IN_POWERSHELL = 'Run this once in PowerShell.'
const APPS: { app: keyof AiSetup; name: string; how: string }[] = [
  { app: 'code', name: 'Claude Code', how: IN_POWERSHELL },
  {
    app: 'cursor',
    name: 'Cursor',
    how: `${IN_POWERSHELL} Cursor then asks whether to install it.`,
  },
  { app: 'vsCode', name: 'VS Code', how: IN_POWERSHELL },
  {
    app: 'desktop',
    name: 'Other AI apps',
    how: 'For AI apps that can start a program on this PC, and for Claude Desktop without the file. In Claude Desktop, open the settings, choose Developer and then Edit Config, and add these lines to the file. Then start it again.',
  },
]

/** Lets AI apps on this PC save videos and look into the saved ones, and shows what they need for it. */
export function AiSettings() {
  const { settings, setAiApps } = useAppStore()
  const isOn = settings?.aiApps === true
  return (
    <SettingLine name="AI apps" value={isOn ? 'Allowed' : 'Off'}>
      <SwitchRow
        name="Let AI apps save videos"
        note="An AI app on this PC, like Claude, can then search YouTube, list the videos of a channel, read the text of a video, save it and stop it. It cannot delete saved videos, change settings or see your sign-ins. The titles, texts and file names that it asks for go to the company behind the AI app."
        isOn={isOn}
        // Whoever switches this on again later may have forgotten the other one.
        onChange={(aiApps) => setAiApps({ aiApps, ...(!aiApps && { aiSavedVideos: false }) })}
      />
      {isOn && (
        <>
          <SwitchRow
            name="Let AI apps look into saved videos"
            note="An AI app can then search your saved videos and see single pictures of them. The titles, sentences and pictures that it finds go to the AI app and to the company behind it."
            isOn={settings.aiSavedVideos}
            onChange={(aiSavedVideos) => setAiApps({ aiSavedVideos })}
          />
          <AiActivity />
          <Setup />
        </>
      )}
    </SettingLine>
  )
}

function Setup() {
  const [setup, setSetup] = useState<AiSetup | null>(null)
  useEffect(() => void grabmux.getAiSetup().then(setSetup), [])
  if (!setup) return null
  return (
    <>
      <Row
        name="Claude Desktop"
        note="Drag this file into the window of Claude Desktop, which then asks whether to install Grabmux."
        control={<Button onClick={() => void grabmux.showAiFile()}>Show the file</Button>}
      />
      {APPS.map(({ app, name, how }) => (
        <CopyRow
          key={app}
          name={name}
          note={how}
          text={setup[app]}
          copy={() => grabmux.copyAiSetup({ app })}
        />
      ))}
    </>
  )
}
