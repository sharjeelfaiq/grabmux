import { useEffect, useState } from 'react'
import type { CopiedLinks, SessionReply } from '@shared/api'
import { APP_NAME } from '@shared/app-info'
import { qualityName, type QualityChoice } from '@shared/quality'
import type { Theme } from '@shared/theme'
import { AppVersion } from '@/components/app-update'
import { EngineVersions } from '@/components/engine-versions'
import { FeedbackButton } from '@/components/feedback-button'
import { CONTAINER_CHOICES } from '@/components/format-picker'
import { PageLayout } from '@/components/page-layout'
import { Row, Rows, WithAction } from '@/components/rows'
import { ChangeFolderButton, SaveFolderPath } from '@/components/save-folder'
import { Button } from '@/components/ui/button'
import { NativeSelect } from '@/components/ui/native-select'
import { RadioChoices } from '@/components/ui/radio-choices'
import { useAppStore } from '@shared/ui/app-store'

const RESOLUTIONS = [2160, 1440, 1080, 720, 480, 360]
const DEFAULT_QUALITIES: QualityChoice[] = [
  { kind: 'best' },
  ...RESOLUTIONS.map((resolution) => ({ kind: 'resolution' as const, resolution })),
  { kind: 'compatible' },
  { kind: 'audio' },
  { kind: 'audio', format: 'm4a' },
]
function valueOf(choice: QualityChoice): string {
  if (choice.kind === 'resolution') return `${choice.resolution}`
  return choice.kind === 'audio' && choice.format ? choice.format : choice.kind
}

const THEMES: { value: Theme; label: string }[] = [
  { value: 'system', label: 'Same as Windows' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
]

const COPIED_LINKS: { value: CopiedLinks; label: string }[] = [
  { value: 'fill', label: 'Fill in when I open Grabmux' },
  { value: 'notify', label: 'Also tell me at once' },
  { value: 'off', label: 'Off' },
]

const NOTIFICATIONS = [
  { value: true, label: 'On' },
  { value: false, label: 'Off' },
]

export function SettingsPage() {
  const {
    settings,
    setDefaultQuality,
    setDefaultContainer,
    setTheme,
    setNotifications,
    setCopiedLinks,
    openPage,
  } = useAppStore()
  if (!settings) return <PageLayout title="Settings">{null}</PageLayout>
  return (
    <PageLayout title="Settings">
      <Rows>
        <Row name="Save folder">
          <WithAction action={<ChangeFolderButton />}>
            <SaveFolderPath />
          </WithAction>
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
            tells you before the download starts. If it has no M4A sound, the original format is
            used.
          </p>
        </Row>
        <Row name="Default format">
          <RadioChoices
            label="Default format"
            choices={CONTAINER_CHOICES}
            chosen={settings.defaultContainer}
            onChange={(container) => void setDefaultContainer(container)}
          />
          <p className="text-muted-foreground">
            Used for Best quality and for a chosen resolution.
          </p>
        </Row>
        <Row name="Theme">
          <RadioChoices
            label="Theme"
            choices={THEMES}
            chosen={settings.theme}
            onChange={(theme) => void setTheme(theme)}
          />
        </Row>
        <Row name="Copied links">
          <RadioChoices
            label="Copied links"
            choices={COPIED_LINKS}
            chosen={settings.copiedLinks}
            onChange={(copiedLinks) => void setCopiedLinks(copiedLinks)}
          />
          <p className="text-muted-foreground">
            When you go to Grabmux after copying a video link, the link is already filled in.
            Windows can also show a notification as soon as you copy one, while Grabmux is open.
            Anything else that you copied is ignored and never kept.
          </p>
        </Row>
        <Row name="Notifications">
          <RadioChoices
            label="Notifications"
            choices={NOTIFICATIONS}
            chosen={settings.notifications}
            onChange={(notifications) => void setNotifications(notifications)}
          />
          <p className="text-muted-foreground">
            Windows tells you when a download or the queue ends while another window is in front.
          </p>
        </Row>
        <Row name="Download engine">
          <EngineVersions />
        </Row>
        <Row name={APP_NAME}>
          <AppVersion />
        </Row>
        <Row name="Feedback">
          <WithAction action={<FeedbackButton />}>
            <p>Report a problem, suggest a change or say what worked.</p>
            <p className="text-muted-foreground">
              The form opens in your browser. It needs a free GitHub account, and your answers are
              public. Read a log before you share it.
            </p>
          </WithAction>
        </Row>
        <SignInRow />
      </Rows>
      <div className="border-t border-border pt-2">
        <Button variant="link" className="-ml-2" onClick={() => openPage('about')}>
          About and licences
        </Button>
      </div>
    </PageLayout>
  )
}

/** Shown only when there is a sign-in to delete. */
function SignInRow() {
  const [session, setSession] = useState<SessionReply | null>(null)
  const [hasFailed, setHasFailed] = useState(false)
  useEffect(() => void grabmux.getSession().then(setSession), [])
  const remove = async () => {
    try {
      setSession(await grabmux.deleteSession())
    } catch {
      setHasFailed(true)
    }
  }
  if (!session?.isSaved) return null
  return (
    <Row name="YouTube sign-in">
      <WithAction action={<Button onClick={() => void remove()}>Delete sign-in</Button>}>
        <p>A sign-in is saved on this PC. It is encrypted and sent only to YouTube.</p>
      </WithAction>
      {hasFailed && (
        <p role="alert" className="text-destructive">
          The sign-in could not be deleted. Close Grabmux, open it and try again.
        </p>
      )}
    </Row>
  )
}
