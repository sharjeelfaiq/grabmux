import { useEffect, useState } from 'react'
import type { SessionReply } from '@shared/api'
import { APP_NAME } from '@shared/app-info'
import { containerSchema, qualityName, type QualityChoice } from '@shared/quality'
import { AppVersion } from '@/components/app-update'
import { EngineVersions } from '@/components/engine-versions'
import { PageLayout } from '@/components/page-layout'
import { Row, Rows } from '@/components/rows'
import { ChangeFolderButton, SaveFolderPath } from '@/components/save-folder'
import { Button } from '@/components/ui/button'
import { NativeSelect } from '@/components/ui/native-select'
import { useAppStore } from '@/store/app-store'

const RESOLUTIONS = [2160, 1440, 1080, 720, 480, 360]
const DEFAULT_QUALITIES: QualityChoice[] = [
  { kind: 'best' },
  ...RESOLUTIONS.map((resolution) => ({ kind: 'resolution' as const, resolution })),
  { kind: 'compatible' },
  { kind: 'audio' },
]
const valueOf = (choice: QualityChoice) =>
  choice.kind === 'resolution' ? `${choice.resolution}` : choice.kind

export function SettingsPage() {
  const { settings, setDefaultQuality, setDefaultContainer, openPage } = useAppStore()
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
              const picked = DEFAULT_QUALITIES.find((choice) => valueOf(choice) === target.value)
              if (picked) void setDefaultQuality(picked)
            }}
          >
            {DEFAULT_QUALITIES.map((choice) => (
              <option key={valueOf(choice)} value={valueOf(choice)}>
                {qualityName(choice)}
              </option>
            ))}
          </NativeSelect>
          <p className="pt-1 text-muted-foreground">
            If a video does not have the chosen resolution, Grabmux uses the next lower one and
            tells you before the download starts.
          </p>
        </Row>
        <Row name="Default format">
          <NativeSelect
            aria-label="Default format"
            className="min-h-10"
            value={settings.defaultContainer}
            onChange={({ target }) => void setDefaultContainer(containerSchema.parse(target.value))}
          >
            {containerSchema.options.map((container) => (
              <option key={container} value={container}>
                {container.toUpperCase()}
              </option>
            ))}
          </NativeSelect>
          <p className="pt-1 text-muted-foreground">
            Used for Best quality and for a chosen resolution.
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
      <Button variant="link" className="-ml-2" onClick={() => openPage('about')}>
        About and licences
      </Button>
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
