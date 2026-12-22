import { useEffect, useState } from 'react'
import type { SessionReply } from '@shared/api'
import { APP_NAME } from '@shared/app-info'
import type { QualityChoice } from '@shared/quality'
import { AppVersion } from '@/components/app-update'
import { EngineVersions } from '@/components/engine-versions'
import { PageLayout } from '@/components/page-layout'
import { Row, Rows } from '@/components/rows'
import { ChangeFolderButton, SaveFolderPath } from '@/components/save-folder'
import { Button } from '@/components/ui/button'
import { NativeSelect } from '@/components/ui/native-select'
import { useAppStore } from '@/store/app-store'

const RESOLUTIONS = [2160, 1440, 1080, 720, 480, 360]
const DEFAULT_QUALITIES: { value: string; label: string; choice: QualityChoice }[] = [
  { value: 'best', label: 'Best quality', choice: { kind: 'best' } },
  ...RESOLUTIONS.map((resolution) => ({
    value: `${resolution}`,
    label: `${resolution}p`,
    choice: { kind: 'resolution' as const, resolution },
  })),
  { value: 'compatible', label: 'Plays anywhere (MP4)', choice: { kind: 'compatible' } },
  { value: 'audio', label: 'Audio only', choice: { kind: 'audio' } },
]
const valueOf = (choice: QualityChoice) =>
  choice.kind === 'resolution' ? `${choice.resolution}` : choice.kind

export function SettingsPage() {
  const { settings, setDefaultQuality } = useAppStore()
  if (!settings) return <PageLayout title="Settings">{null}</PageLayout>
  return (
    <PageLayout title="Settings">
      <Rows>
        <Row name="Save folder">
          <SaveFolderPath />
          <div className="pt-2">
            <ChangeFolderButton />
          </div>
        </Row>
        <Row name="Default quality">
          <NativeSelect
            aria-label="Default quality"
            className="min-h-10"
            value={valueOf(settings.defaultQuality)}
            onChange={({ target }) => {
              const picked = DEFAULT_QUALITIES.find(({ value }) => value === target.value)
              if (picked) void setDefaultQuality(picked.choice)
            }}
          >
            {DEFAULT_QUALITIES.map(({ value, label }) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </NativeSelect>
          <p className="pt-1 text-muted-foreground">
            If a video does not have the chosen resolution, Grabmux uses the next lower one and
            tells you before the download starts.
          </p>
        </Row>
        <Row name="Download engine">
          <EngineVersions />
        </Row>
        <Row name={APP_NAME}>
          <AppVersion />
        </Row>
        <SignInRow />
      </Rows>
    </PageLayout>
  )
}

/** Shown only when there is a sign-in to delete. */
function SignInRow() {
  const [session, setSession] = useState<SessionReply | null>(null)
  const [hasFailed, setHasFailed] = useState(false)
  useEffect(() => void window.grabmux.getSession().then(setSession), [])
  const remove = async () => {
    try {
      setSession(await window.grabmux.deleteSession())
    } catch {
      setHasFailed(true)
    }
  }
  if (!session?.isSaved) return null
  return (
    <Row name="YouTube sign-in">
      <p>A sign-in is saved on this PC. It is encrypted and sent only to YouTube.</p>
      {hasFailed && (
        <p role="alert" className="text-destructive">
          The sign-in could not be deleted. Close Grabmux, open it and try again.
        </p>
      )}
      <div className="pt-2">
        <Button onClick={() => void remove()}>Delete sign-in</Button>
      </div>
    </Row>
  )
}
